// Warm-up and quality keeper of the battle across a system (big-stage.js).
//   THREE_DIR=…/node_modules/three node --test big-warm.test.mjs      No THREE_DIR: skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict';
import { existsSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const fallback = new URL('../../../nmb-three/node_modules/three', import.meta.url);
const DIR = process.env.THREE_DIR || (existsSync(new URL('build/three.module.js', fallback)) ? fileURLToPath(fallback) : '');

if (!DIR) test('big stage warm-up and keeper', { skip: 'THREE_DIR is not set' }, () => {});
else {
  registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
  const THREE = await import('three');
  const { BigStage, GIVES, idOf } = await import('./big-stage.js');
  const { Far, Shields } = await import('./big-far.js');
  const { mould } = await import('./fleet-class.js');
  const { Fleet } = await import('./fleet-draw.js');
  const { FX } = await import('./fx-kit.js');
  const { Fx } = await import('./show-weapons-kit.js');
  const { STEPS } = await import('./fleet-govern.js');
  const { LEVEL, EASE } = await import('./fx-core.js');
  const { addLights } = await import('./stage.js');
  const { KINDS } = await import('./big-law.js');
  const { War } = await import('./big.js');
  const { Melee } = await import('./big-melee.js');

  globalThis.innerWidth ??= 1366; globalThis.innerHeight ??= 768; globalThis.devicePixelRatio ??= 1;

  // counting stand-in for WebGLRenderer: models Three.js WebGLPrograms + WebGLShaderCache (ShaderMaterial stage ids are evicted when the last material using a source is disposed)
  function fakeRenderer() {
    const programs = [], byKey = new Map(), draws = [], sizes = [], clearedTargets = [];
    const shaderCache = new Map();
    let nextShaderId = 1, rt = null;
    const gl = {
      ARRAY_BUFFER: 1, ELEMENT_ARRAY_BUFFER: 2, COPY_WRITE_BUFFER: 3, STATIC_DRAW: 4, TEXTURE_2D: 5,
      RGBA: 6, FLOAT: 7, UNSIGNED_SHORT: 8, UNSIGNED_INT: 9, VERTEX_ARRAY_BINDING: 10,
      UNPACK_ROW_LENGTH: 11, UNPACK_SKIP_PIXELS: 12, UNPACK_SKIP_ROWS: 13, UNPACK_ALIGNMENT: 14,
      UNPACK_FLIP_Y_WEBGL: 15, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 16,
      createBuffer: () => ({}), deleteBuffer() {}, bindBuffer() {}, bufferData() {}, bufferSubData() {},
      bindVertexArray() {}, getParameter: () => null, texSubImage2D() {}, getExtension: () => null,
    };
    const stageId = (code, m) => {
      if (!code) return 0;
      let st = shaderCache.get(code);
      if (!st) { st = { id: nextShaderId++, usedTimes: 0 }; shaderCache.set(code, st); }
      if (!m._stages.has(code)) { m._stages.add(code); st.usedTimes++; }
      return st.id;
    };
    const ensureDisposeHook = (m) => {
      if (m._boundProgs) return;
      m._boundProgs = new Set();
      m._stages = new Set();
      const orig = m.dispose.bind(m);
      m.dispose = () => {
        orig();
        for (const q of m._boundProgs) {
          if (--q.usedTimes === 0) {
            const idx = programs.indexOf(q); if (idx >= 0) programs.splice(idx, 1);
            byKey.delete(q.cacheKey); q.destroy();
          }
        }
        m._boundProgs.clear();
        for (const code of m._stages) {
          const st = shaderCache.get(code);
          if (st && --st.usedTimes === 0) shaderCache.delete(code);
        }
        m._stages.clear();
      };
    };
    const matKey = (m, obj, shadowOn, isDepth) => {
      ensureDisposeHook(m);
      const defs = m.defines ? Object.keys(m.defines).sort().map((k) => `${k}=${m.defines[k]}`).join(',') : '';
      const custom = m.customProgramCacheKey?.() || '';
      const kind = isDepth ? 'depth' : m.type;
      const sh = m.isShaderMaterial ? `${stageId(m.vertexShader, m)}:${stageId(m.fragmentShader, m)}` : '';
      const lit = m.isMeshStandardMaterial ? (shadowOn ? 'sh1' : 'sh0') : '';
      return `${kind}|${custom}|${defs}|side=${m.side}|inst=${!!obj.isInstancedMesh}|${lit}|${sh}`;
    };
    const touch = (key, m) => {
      ensureDisposeHook(m);
      let p = byKey.get(key);
      if (!p) {
        p = { cacheKey: key, usedTimes: 0, destroyed: false, destroy() { this.destroyed = true; } };
        byKey.set(key, p); programs.push(p);
      }
      if (!m._boundProgs.has(p)) { m._boundProgs.add(p); p.usedTimes++; }
      return p;
    };
    const R = {
      domElement: { width: 1366, height: 768 },
      shadowMap: { enabled: true, autoUpdate: false, needsUpdate: false, render() {} },
      info: { programs, render: { triangles: 0, calls: 0 }, reset() { this.render.triangles = this.render.calls = 0; } },
      properties: { get: () => ({}) },
      state: { pixelStorei() {}, bindTexture() {} },
      getContext: () => gl,
      setSize(w, h) { this.domElement.width = w; this.domElement.height = h; sizes.push([w, h]); },
      getDrawingBufferSize(v) { return v.set(this.domElement.width, this.domElement.height); },
      getRenderTarget: () => rt,
      setRenderTarget(t) { rt = t; },
      getClearColor(c) { return c.set(0); },
      getClearAlpha: () => 1,
      setClearColor() {},
      clear() { if (rt) clearedTargets.push(rt); },
      dispose() {},
      forceContextLoss() {},
      render(scene, cam) {
        const shadowOn = !!(scene.children.some((x) => x.isDirectionalLight && x.castShadow));
        if (this.shadowMap.enabled && this.shadowMap.needsUpdate && shadowOn) {
          this.shadowMap.needsUpdate = false;
          const lights = scene.children.filter((x) => x.isDirectionalLight);
          for (const l of lights) if (l.castShadow && !l.shadow.map) l.shadow.map = { isShadowMap: true };
          this.shadowMap.render(lights, scene, cam);
          scene.traverse((o) => {
            if (!o.visible || !o.castShadow) return;
            if (o.isInstancedMesh && o.count === 0) return;
            if (o.geometry?.isInstancedBufferGeometry && o.geometry.instanceCount === 0) return;
            const dm = o.customDepthMaterial || new THREE.MeshDepthMaterial();
            const key = matKey(dm, o, true, true);
            touch(key, dm);
            draws.push({ pass: 'shadow', key, w: this.domElement.width, h: this.domElement.height, obj: o });
          });
        }
        scene.traverse((o) => {
          if (!o.visible || !(o.isMesh || o.isPoints || o.isLine || o.isLineSegments)) return;
          if (o.isInstancedMesh && o.count === 0) return;
          if (o.geometry?.isInstancedBufferGeometry && o.geometry.instanceCount === 0) return;
          if (o.geometry?.drawRange?.count === 0) return;
          o.onBeforeRender?.(this, scene, cam, o.geometry, o.material, null);
          const m = o.material;
          if (!m) return;
          const key = matKey(m, o, shadowOn, false);
          touch(key, m);
          draws.push({ pass: 'main', key, w: this.domElement.width, h: this.domElement.height, shadowOn, obj: o, mat: m, geo: o.geometry });
        });
      },
    };
    return { R, programs, byKey, draws, sizes, clearedTargets };
  }

  function makeStage(R, models) {
    const s = Object.create(BigStage.prototype);
    const scene = s.scene = new THREE.Scene();
    const sun = s.sun = addLights(scene, 1024).sun;
    const cam = s.cam = new THREE.PerspectiveCamera(46, 16 / 9, 14, 6e5);
    const canvas = s.canvas = { style: { visibility: '' } };
    Object.assign(s, { R, canvas, t: 0, ships: [], shots: [], marks: [], kicks: new Map(), soft: false, tick: 0, ms: [], gives: 1, yardIds: ['exuProle9', 'exuProle6'] });
    s.fx = new Fx(scene, { streaks: 100, puffs: 100, bits: 16 });
    s.vfx = new FX(scene, cam, { sun, motes: 200, scrap: 60 });
    s.world = new THREE.Mesh(new THREE.SphereGeometry(10, 4, 4), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }));
    s.moon = new THREE.Mesh(new THREE.SphereGeometry(5, 4, 4), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }));
    scene.add(s.world, s.moon);
    let bloomOn = false;
    s.C = {
      passes: [{ materialHighPassFilter: {}, setSize() {} }],
      setSize() {},
      render() {
        bloomOn = true;
        R.render(s.vfx.pane.scene, s.vfx.pane.cam);
      },
    };
    EASE.step = () => {}; EASE.value = 1;
    // 3 Fleets sharing the same renderer (inline threads=0 for deterministic Node testing)
    s.fleets = Array.from({ length: 3 }, () => new Fleet({ scene, cam, renderer: R, vfx: s.vfx, threads: 0 }));
    for (const F of s.fleets) for (const o of [F.people.far, F.people.lamps, F.people.frost]) { const M = o.material; M.vertexShader = M.vertexShader.replace(/\}\s*$/, 'if(gl_Position.w>5200.)gl_Position=vec4(2.,2.,2.,1.);}'); }
    s.shields = new Shields(scene, 16);
    s.models = models;
    s.far = new Far(scene, s.models, 32);
    s.step(1, true);
    s.fit(true);
    return { s, get bloomOn() { return bloomOn; } };
  }

  test('warm-up builds full and light programs at 8x8, pins them, clears shadow map, and builds 0 new programs across battle 1 and battle 2', async () => {
    assert.equal(typeof BigStage.prototype.warm, 'function', 'BigStage must define warm()');
    const allIds = [...new Set([...Object.values(KINDS).map((k) => k.model), 'exuProle9', 'exuProle6'])];
    const models = new Map();
    for (const id of allIds) models.set(id, await mould(idOf(id)));
    const { R, programs, byKey, draws, sizes, clearedTargets } = fakeRenderer();
    const st = makeStage(R, models), { s } = st;
    const seenVis = [], tolds = [];
    const origRender = s.C.render;
    s.C.render = () => { seenVis.push(s.canvas.style.visibility); origRender(); };

    const origRand = Math.random;
    const nonUuidRand = [];
    Math.random = () => {
      const caller = (new Error().stack || '').split('\n')[2] || '';
      if (!/generateUUID\b.*three\.(core|module)\.js/.test(caller)) nonUuidRand.push(caller.trim());
      return origRand();
    };
    try { await s.warm((what, k) => tolds.push([what, k])); } finally { Math.random = origRand; }
    assert.deepEqual(nonUuidRand, [], 'warm-up game code must not draw from Math.random');

    // 1. Drew small (8x8), hid canvas, cleared warm-up shadow map, and restored full size + visibility
    assert.ok(sizes.some(([w, h]) => w === 8 && h === 8), 'warm-up must draw small (8x8)');
    assert.ok(seenVis.length > 0 && seenVis.every((v) => v === 'hidden'), 'canvas must be hidden during warm-up');
    assert.equal(s.canvas.style.visibility, '', 'canvas visibility must be restored');
    assert.ok(s.w >= 320 && s.h >= 200, 'full viewport size must be restored');
    assert.equal(s.gives, 1, 'initial gives step must be restored');
    assert.ok(st.bloomOn, 'EffectComposer must render during warm-up');
    assert.ok(tolds.length >= 3 && tolds.at(-1)[1] === 1, 'progress callback must report warm-up to 100%');
    assert.ok(s.sun.shadow.map && clearedTargets.includes(s.sun.shadow.map), 'warm-up shadow map target must be cleared');
    assert.equal(s.sun.shadow.intensity, 0, 'sun shadow intensity stays 0 until first runtime shadow pass');

    // 2. Covered full (shadow ON) and light (shadow OFF + LITE) programs, shadow pass, hulls, ribs, flames, pods, people, scrap + shard, gas, blasts, shields, far, world/moon
    const keys = new Set(draws.map((d) => d.key));
    const has = (re, msg) => assert.ok([...keys].some((k) => re.test(k)), `missing ${msg}`);
    has(/burn.*-fleet.*sh1/, 'full near hull with shadows');
    has(/burn.*-fleet.*FAR=1.*sh1/, 'FAR hull with shadows');
    has(/burn.*-fleet.*FAR=1,LITE=1.*sh0/, 'LITE hull without shadows');
    has(/depth\|fleet-depth/, 'hull shadow depth pass');
    has(/fleet-rib\|.*side=0.*sh1/, 'torn frames near (FrontSide) with shadows');
    has(/fleet-rib\|.*side=2.*sh1/, 'torn frames far (DoubleSide) with shadows');
    has(/fleet-rib\|.*side=0.*sh0/, 'torn frames near without shadows');
    has(/fleet-rib\|.*side=2.*sh0/, 'torn frames far without shadows');
    has(/depth\|fleet-rib-depth/, 'torn frames shadow depth pass');
    has(/fx-scrap\|.*sh1/, 'scrap with shadows');
    has(/fx-scrap\|.*sh0/, 'scrap without shadows');
    has(/fx-shard\|.*sh1/, 'Congress shard scrap with shadows');
    has(/fx-shard\|.*sh0/, 'Congress shard scrap without shadows');
    assert.ok(draws.some((d) => d.obj === s.fleets[0].pod && d.shadowOn), 'pods with shadows');
    assert.ok(draws.some((d) => d.obj === s.fleets[0].pod && !d.shadowOn), 'pods without shadows');
    assert.ok(draws.some((d) => d.obj === s.fleets[0].flame.m), 'flames');
    assert.ok(draws.some((d) => d.obj === s.fx.b && d.pass === 'shadow'), 'fx loose plates shadow pass');
    assert.ok(draws.some((d) => d.obj === s.fx.b && d.shadowOn), 'fx loose plates with shadows');
    assert.ok(draws.some((d) => d.obj === s.fx.b && !d.shadowOn), 'fx loose plates without shadows');
    assert.ok(draws.some((d) => d.obj === s.fx.s), 'fx streaks');
    assert.ok(draws.some((d) => d.obj === s.fx.p), 'fx puffs');
    assert.ok(draws.some((d) => d.obj === s.vfx.gas.m), 'vfx gas');
    assert.ok(draws.some((d) => d.obj === s.vfx.blasts.m), 'vfx blasts');
    assert.ok(draws.some((d) => d.obj === s.vfx.motes.m), 'vfx motes');
    assert.ok(draws.some((d) => d.obj === s.shields.q.m), 'shields');
    assert.ok(draws.some((d) => d.obj === s.far.jets.m), 'far jets');
    assert.ok(draws.some((d) => d.obj === s.far.marks.m), 'far quiet markers');
    for (const q of s.far.kinds.values()) assert.ok(draws.some((d) => d.obj === q.m), 'far ship kind');
    for (const o of s.fleets[0].people.all) assert.ok(draws.some((d) => d.obj === o), 'people draw object');
    assert.ok(draws.some((d) => d.obj === s.world) && draws.some((d) => d.obj === s.moon), 'planet and moon');
    for (const id of models.keys()) {
      const C = models.get(id);
      assert.ok(draws.some((d) => d.geo === C.whole[0]), `${id} whole[0]`);
      assert.ok(draws.some((d) => d.geo === C.cut[0]), `${id} cut[0]`);
    }

    // 3. Nothing left behind after warm-up
    const F0 = s.fleets[0];
    assert.equal(F0.ships.length, 0, 'no temporary ship left in Fleet');
    assert.equal(F0.byId.size, 0);
    assert.equal(F0.ids, 0, 'Fleet ids reset');
    assert.equal(F0.tick, 0, 'Fleet tick reset');
    assert.equal(F0.t, 0, 'Fleet time reset');
    assert.equal(F0.cellTop, 0, 'Fleet cellTop reset');
    assert.equal(F0.holes.length, 0);
    assert.equal(F0.threads[0].inline.ships.size, 0, 'no ship left in damage Host');
    assert.equal(F0.people.rows.length, 0);
    assert.ok(F0.people.all.every((o) => !o.visible), 'people hidden after warm');
    assert.equal(s.vfx.clock.value, 0);
    assert.equal(s.vfx.gas.g.instanceCount, 0);
    assert.equal(s.vfx.blasts.g.instanceCount, 0);
    assert.equal(s.vfx.motes.r.g.instanceCount, 0);
    assert.ok(s.vfx.scrap.k.every((k) => k.r.n === 0), 'scrap cleared');
    assert.ok(s.vfx.lamps.l.every((l) => l.intensity === 0), 'lamps dark');
    assert.equal(s.fx.ns + s.fx.np + s.fx.nb, 0, 'fx cleared');
    assert.equal(s.far.jets.n, 0);
    assert.equal(s.far.marks.n, 0);
    assert.equal(s.shields.q.n, 0);
    assert.equal(s.world.frustumCulled, true);
    assert.equal(s.moon.frustumCulled, true);

    // 4. Programs stay pinned + ShaderMaterial sources stay cached through start(), battle frames (with hits, shields, lost ship, shadow renewal, light switch) and a second battle
    const countAfterWarm = programs.length;
    assert.ok(countAfterWarm > 15, `expected compiled programs, got ${countAfterWarm}`);
    assert.ok(programs.every((p) => p.stays && !p.destroyed), 'all warmed programs pinned');
    let clock = 1000;
    const playBattle = async (seed) => {
      const war = new War({ seed, hand: true }), melee = new Melee(war);
      await s.start(war, melee);
      const foe = war.ships.find((x) => x.side === 1);
      // force a full hull for a Congress ship too so s.E and s.sheet are exercised across Fleets
      const cng = s.ships.find((q) => q.id.startsWith('cng'));
      if (cng && !cng.f) await s.full(cng);
      s.hear({ kind: 'hit', s: foe.id, from: war.me.p, held: 20, bite: 5 }, 'war');
      s.hear({ kind: 'hit', s: foe.id, from: war.me.p, held: 0, bite: 40 }, 'war');
      s.hear({ kind: 'lost', s: foe.id }, 'war');
      for (let i = 0; i < 6; i++) {
        clock += 33;
        war.run(war.t + 1 / 30);
        melee.step(1 / 30);
        s.frame(1 / 30, clock);
        if (i === 1) assert.equal(s.sun.shadow.intensity, 1, 'shadow intensity restored on second frame');
      }
      // switch to light mode and back to full during free flight
      s.step(4);
      clock += 33; war.run(war.t + 1 / 30); melee.step(1 / 30); s.frame(1 / 30, clock);
      s.step(1);
      assert.equal(s.sun.shadow.intensity, 0, 'dark->lit mutes stale shadow for 1 frame');
      clock += 33; war.run(war.t + 1 / 30); melee.step(1 / 30); s.frame(1 / 30, clock);
      clock += 33; war.run(war.t + 1 / 30); melee.step(1 / 30); s.frame(1 / 30, clock);
      assert.equal(s.sun.shadow.intensity, 1, 'dark->lit forces shadow renewal on frame 2');
    };
    await playBattle(5);
    assert.equal(programs.length, countAfterWarm, 'battle 1 must build 0 new programs');
    await playBattle(7);
    assert.equal(programs.length, countAfterWarm, 'battle 2 on the same page must build 0 new programs');

    // 5. free() unpins all programs and destroys orphaned warm-up hull/depth/shader programs so nothing leaks
    const pinned = [...programs];
    s.free();
    assert.ok(pinned.every((p) => !p.stays), 'free() must unpin every program');
    assert.ok(pinned.filter((p) => /burn.*-fleet|fleet-depth|fleet-rib\|/.test(p.cacheKey)).every((p) => p.destroyed), 'free() must destroy orphaned warm-up and disposed Fleet programs');
    void byKey;
  });

  test('keeper: in a fight at most one step down and never a step up; deferred steps run when free or battle over', () => {
    const s = Object.create(BigStage.prototype);
    const steps = [];
    Object.assign(s, {
      gives: 1, held: false, ms: [], wait: 0, fleets: [], sun: { castShadow: true, shadow: { intensity: 1 } },
      soft: false, m: { free: false }, war: { over: null },
      fit() {},
      step(i, quiet) { steps.push([this.gives, i, s.m.free, !!s.war.over]); BigStage.prototype.step.call(this, i, true); this.wait = 0; void quiet; },
    });
    const feed = (ms, windows = 1) => { for (let w = 0; w < windows; w++) for (let i = 0; i < 45; i++) s.govern(ms); };

    // Slow in a fight (40ms > 34 would normally jump 2 steps 1->3): must take AT MOST ONE step down (1->2)
    feed(40, 1);
    assert.equal(s.gives, 2, 'at most one step down even when m > 34');
    // Still slow for 5 more windows in the same fight: must NOT step down again
    feed(40, 5);
    assert.equal(s.gives, 2, 'no second step down during the same fight');
    // When ship flies free: deferred step (2+2=4 after sustained >34ms) runs right away
    s.m.free = true;
    s.govern(16);
    assert.equal(s.gives, 4, 'deferred step runs when ship flies free');

    // Deferred step down is cancelled if pictures become fast again before fight ends
    s.m.free = false; s.gives = 1; s.fell = null; s.cap = 0; s.slow = null; s.want = null;
    feed(40, 1); // steps 1->2, queues want = 3
    assert.equal(s.gives, 2);
    feed(16, 1); // fast again -> cancels waiting step down
    s.m.free = true;
    s.govern(16);
    assert.equal(s.gives, 2, 'deferred step down cancelled when frames turn fast');

    // Enter a new fight at gives=4; fast frames for 20 windows must NEVER step up during the fight
    s.m.free = false; s.gives = 4; s.slow = null; s.fell = null; s.cap = 0; s.want = null;
    feed(10, 20);
    assert.equal(s.gives, 4, 'never a step up during a fight');
    // Battle ends: deferred step up (4->3) runs right away
    s.war.over = { won: true, why: 'theirs' };
    s.govern(16);
    assert.equal(s.gives, 3, 'deferred step up runs when battle is over');

    // Bounce-back (fell.n >= 2 && m < 36) must NEVER step up during a fight
    s.war.over = null; s.m.free = true; s.gives = 1; s.fell = null; s.cap = 0; s.slow = null; s.want = null;
    feed(33, 1); // free: steps 1->2, fell={ms:33, from:1, n:0, at:1}
    assert.equal(s.gives, 2);
    s.m.free = false;
    feed(33, 1); // in fight: fell.n=1, steps 2->3 (one step down allowed)
    assert.equal(s.gives, 3);
    feed(33, 3); // in fight: fell.n=2 && m<36 wants to bounce back to 1 -> must NOT step up in fight
    assert.equal(s.gives, 3, 'bounce-back must wait until fight ends');
    s.m.free = true;
    s.govern(16);
    assert.equal(s.gives, 1, 'deferred bounce-back runs when free');

    // Bounce-back still works from the second-to-last step (step 5 -> 6 -> back to 5) in free flight
    s.m.free = true; s.gives = GIVES.length - 2; s.fell = null; s.cap = 0; s.slow = null; s.want = null;
    feed(25, 1); // steps 5->6
    assert.equal(s.gives, GIVES.length - 1);
    feed(25, 2); // two slow windows at last step -> bounces back to 5
    assert.equal(s.gives, GIVES.length - 2, 'bounce-back works at the last gives step in free flight');

    // Stale deferred step-up is cancelled if frames turn slow even at max gives
    s.m.free = false; s.gives = GIVES.length - 1; s.slow = null; s.cap = 0; s.fell = null; s.want = null;
    feed(10, 16); // queues want = GIVES.length - 2
    assert.equal(s.gives, GIVES.length - 1);
    feed(30, 1); // turns slow at max gives -> cancels deferred step-up
    s.m.free = true;
    s.govern(16);
    assert.equal(s.gives, GIVES.length - 1, 'stale step-up cancelled after slow frames');
    assert.ok(steps.every(([from, to, free, over]) => free || over || to > from), 'no step up while in a fight');
  });

  test('same seed gives the same battle and Fleet state with and without warm-up (no RNG or table drift)', async () => {
    const { rn, seedFx } = await import('./fx-core.js');
    const allIds = [...new Set([...Object.values(KINDS).map((k) => k.model), 'exuProle9', 'exuProle6'])];
    const models = new Map();
    for (const id of allIds) models.set(id, await mould(idOf(id)));
    const runOnStage = async (doWarm) => {
      const { R } = fakeRenderer();
      const { s } = makeStage(R, models);
      seedFx(77);
      if (doWarm) await s.warm();
      const war = new War({ seed: 5, hand: true }), melee = new Melee(war);
      await s.start(war, melee);
      const foe = war.ships.find((x) => x.side === 1);
      s.hear({ kind: 'hit', s: foe.id, from: war.me.p, held: 0, bite: 40 }, 'war');
      s.hear({ kind: 'lost', s: foe.id }, 'war');
      let clock = 1000;
      for (let i = 0; i < 6; i++) { clock += 33; war.run(war.t + 1 / 30); melee.step(1 / 30); s.frame(1 / 30, clock); }
      const snap = {
        war: war.ships.map((x) => [x.p.map(Math.round), Math.round(x.hull)]),
        fleets: s.fleets.map((F) => ({
          ids: F.ids, tick: F.tick, cellTop: F.cellTop,
          ships: F.ships.map((x) => [x.id, x.base, x.hits, x.count, x.broken, Math.round(x.p.x), Math.round(x.p.z)]),
        })),
        rn: Array.from({ length: 8 }, () => rn()),
      };
      s.free();
      return snap;
    };
    const cold = await runOnStage(false);
    const warm = await runOnStage(true);
    assert.deepEqual(warm, cold, 'warmed stage must produce identical War, Fleet (ids/cells/damage/pieces), and rn() state as cold stage');
    void [STEPS, LEVEL];
  });
}
