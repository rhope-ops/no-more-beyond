// True distance scale, quiet markers, and smooth model/LOD transitions (big-stage.js, big-far.js, fleet-draw.js).
//   THREE_DIR=…/node_modules/three node --test big-distance.test.mjs      No THREE_DIR: skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict';
import { existsSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const fallback = new URL('../../../nmb-three/node_modules/three', import.meta.url);
const DIR = process.env.THREE_DIR || (existsSync(new URL('build/three.module.js', fallback)) ? fileURLToPath(fallback) : '');

if (!DIR) test('big battle distance scale and model transitions', { skip: 'THREE_DIR is not set' }, () => {});
else {
  registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
  const THREE = await import('three');
  const StageMod = await import('./big-stage.js');
  const { BigStage, idOf } = StageMod;
  const { Far, Shields } = await import('./big-far.js');
  const { mould } = await import('./fleet-class.js');
  const { Fleet } = await import('./fleet-draw.js');
  const { FX } = await import('./fx-kit.js');
  const { Fx } = await import('./show-weapons-kit.js');
  const { EASE } = await import('./fx-core.js');
  const { addLights } = await import('./stage.js');
  const { KINDS, RUN } = await import('./big-law.js');
  const { War } = await import('./big.js');
  const { Melee } = await import('./big-melee.js');

  globalThis.innerWidth ??= 1366; globalThis.innerHeight ??= 768; globalThis.devicePixelRatio ??= 1;

  function fakeRenderer() {
    const programs = [], byKey = new Map(), shaderCache = new Map();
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
    const hook = (m) => {
      if (m._boundProgs) return;
      m._boundProgs = new Set(); m._stages = new Set();
      const orig = m.dispose.bind(m);
      m.dispose = () => {
        orig();
        for (const q of m._boundProgs) if (--q.usedTimes === 0) { const i = programs.indexOf(q); if (i >= 0) programs.splice(i, 1); byKey.delete(q.cacheKey); q.destroy(); }
        m._boundProgs.clear();
        for (const code of m._stages) { const st = shaderCache.get(code); if (st && --st.usedTimes === 0) shaderCache.delete(code); }
        m._stages.clear();
      };
    };
    const matKey = (m, obj, shadowOn, isDepth) => {
      hook(m);
      const defs = m.defines ? Object.keys(m.defines).sort().map((k) => `${k}=${m.defines[k]}`).join(',') : '';
      const custom = m.customProgramCacheKey?.() || '';
      const sh = m.isShaderMaterial ? `${stageId(m.vertexShader, m)}:${stageId(m.fragmentShader, m)}` : '';
      const lit = m.isMeshStandardMaterial ? (shadowOn ? 'sh1' : 'sh0') : '';
      return `${isDepth ? 'depth' : m.type}|${custom}|${defs}|side=${m.side}|inst=${!!obj.isInstancedMesh}|${lit}|${sh}`;
    };
    const touch = (key, m) => {
      hook(m);
      let p = byKey.get(key);
      if (!p) { p = { cacheKey: key, usedTimes: 0, destroyed: false, destroy() { this.destroyed = true; } }; byKey.set(key, p); programs.push(p); }
      if (!m._boundProgs.has(p)) { m._boundProgs.add(p); p.usedTimes++; }
    };
    const R = {
      domElement: { width: 1366, height: 768 },
      shadowMap: { enabled: true, autoUpdate: false, needsUpdate: false, render() {} },
      info: { programs, render: { triangles: 0, calls: 0 }, reset() { this.render.triangles = this.render.calls = 0; } },
      properties: { get: () => ({}) },
      state: { pixelStorei() {}, bindTexture() {} },
      getContext: () => gl,
      setSize(w, h) { this.domElement.width = w; this.domElement.height = h; },
      getDrawingBufferSize(v) { return v.set(this.domElement.width, this.domElement.height); },
      getRenderTarget: () => rt,
      setRenderTarget(t) { rt = t; },
      getClearColor(c) { return c.set(0); },
      getClearAlpha: () => 1,
      setClearColor() {},
      clear() {},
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
            touch(matKey(dm, o, true, true), dm);
          });
        }
        scene.traverse((o) => {
          if (!o.visible || !(o.isMesh || o.isPoints || o.isLine || o.isLineSegments)) return;
          if (o.isInstancedMesh && o.count === 0) return;
          if (o.geometry?.isInstancedBufferGeometry && o.geometry.instanceCount === 0) return;
          if (o.geometry?.drawRange?.count === 0) return;
          o.onBeforeRender?.(this, scene, cam, o.geometry, o.material, null);
          if (o.material) touch(matKey(o.material, o, shadowOn, false), o.material);
        });
      },
    };
    return { R, programs };
  }

  function makeStage(R, models, W = 1366, H = 768) {
    globalThis.innerWidth = W; globalThis.innerHeight = H; globalThis.devicePixelRatio = 1;
    const s = Object.create(BigStage.prototype);
    const scene = s.scene = new THREE.Scene();
    const sun = s.sun = addLights(scene, 1024).sun;
    const cam = s.cam = new THREE.PerspectiveCamera(46, W / H, 14, 6e5);
    Object.assign(s, { R, canvas: { style: { visibility: '' } }, t: 0, ships: [], shots: [], marks: [], kicks: new Map(), soft: false, tick: 0, ms: [], gives: 0, yardIds: ['exuProle9', 'exuProle6'] });
    s.fx = new Fx(scene, { streaks: 100, puffs: 100, bits: 16 });
    s.vfx = new FX(scene, cam, { sun, motes: 200, scrap: 60 });
    s.world = new THREE.Mesh(new THREE.SphereGeometry(10, 4, 4), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }));
    s.moon = new THREE.Mesh(new THREE.SphereGeometry(5, 4, 4), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(0.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }));
    scene.add(s.world, s.moon);
    s.C = { passes: [{ materialHighPassFilter: {}, setSize() {} }], setSize() {}, render() { R.render(s.vfx.pane.scene, s.vfx.pane.cam); } };
    EASE.step = () => {}; EASE.value = 1;
    s.fleets = [new Fleet({ scene, cam, renderer: R, vfx: s.vfx, threads: 0 })];
    s.shields = new Shields(scene, 16);
    s.models = models;
    s.far = new Far(scene, s.models, 32);
    s.step(0, true);
    s.fit(true);
    return s;
  }

  // Project the actually drawn geometry of a ship (far instanced mesh and/or true hull mesh) into CSS pixels.
  // Inspects Far's vertex shader so base (which scales by iK.x = grow) is measured honestly alongside the branch.
  function drawnSpanPx(stage, q) {
    const cam = stage.cam, W = stage.W, H = stage.H;
    const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const v = new THREE.Vector3();
    const projectBox = (geo, toWorld) => {
      const pos = geo.attributes.position.array, ix = geo.index?.array;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const n = ix ? ix.length : pos.length / 3;
      for (let i = 0; i < n; i++) {
        const k = (ix ? ix[i] : i) * 3;
        toWorld(v, pos[k], pos[k + 1], pos[k + 2]).applyMatrix4(pv);
        const sx = (v.x * .5 + .5) * W, sy = (.5 - v.y * .5) * H;
        if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
      }
      return Math.max(maxX - minX, maxY - minY);
    };
    let farPx = null, hullPx = null;
    const fq = stage.far.kinds.get(q.id);
    if (fq && fq.n > 0) {
      const scalesByIKx = /position\s*\*\s*iK\.x/.test(fq.m.material.vertexShader);
      for (let i = 0; i < fq.n; i++) {
        const o = i * 3, px = fq.a.iP.array[o], py = fq.a.iP.array[o + 1], pz = fq.a.iP.array[o + 2];
        if (Math.hypot(px - q.p[0], py - q.p[1], pz - q.p[2]) > 1) continue;
        const sc = scalesByIKx ? fq.a.iK.array[i * 2] : 1;
        const nx = fq.a.iN.array[o], ny = fq.a.iN.array[o + 1], nz = fq.a.iN.array[o + 2];
        const yx = fq.a.iY.array[o], yy = fq.a.iY.array[o + 1], yz = fq.a.iY.array[o + 2];
        const zx = ny * yz - nz * yy, zy = nz * yx - nx * yz, zz = nx * yy - ny * yx;
        farPx = projectBox(fq.g, (out, x, y, z) => {
          const sx = x * sc, sy = y * sc, sz = z * sc;
          return out.set(nx * sx + yx * sy + zx * sz + px, ny * sx + yy * sy + zy * sz + py, nz * sx + yz * sy + zz * sz + pz);
        });
        break;
      }
    }
    if (q.f && q.f.M.visible) {
      const m = q.f.m;
      hullPx = projectBox(q.f.M.geometry, (out, x, y, z) => out.set(
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
      ));
    }
    return { farPx, hullPx, drawnPx: hullPx != null && farPx != null ? hullPx * (q.blend ?? 1) + farPx * (1 - (q.blend ?? 1)) : (hullPx ?? farPx) };
  }

  const allIds = [...new Set([...Object.values(KINDS).map((k) => k.model), 'exuProle9', 'exuProle6'])];
  const models = new Map();
  for (const id of allIds) models.set(id, await mould(idOf(id)));

  test('drawn screen length is proportional to 1 / distance within 3% from 40 km to 2 km (fails on base grow)', async () => {
    const { R } = fakeRenderer();
    const s = makeStage(R, models, 1366, 768);
    const war = new War({ seed: 5, battle: 'fleet', hand: true }), melee = new Melee(war);
    await s.start(war, melee);
    // fix camera at origin looking along -Z so every ship placed at (0, 0, -d) is dead-center broadside
    s.cam.position.set(0, 0, 0); s.cam.up.set(0, 1, 0); s.cam.fov = 46; s.cam.lookAt(0, 0, -1000);
    s.cam.updateProjectionMatrix(); s.cam.updateMatrixWorld(); s.cam.matrixWorldInverse.copy(s.cam.matrixWorld).invert();
    s.mapped = 0;

    // hide every other ship and test one representative of every non-player combat ship model in the fleet battle
    const distances = [40000, 30000, 20000, 15000, 12000, 8000, 4000, 2000];
    const combatIds = [...new Set(s.ships.filter((q) => q.s !== war.me).map((q) => q.id))];
    assert.ok(combatIds.length >= 5, `expected >= 5 combat models, got ${combatIds}`);
    for (const modelId of combatIds) {
      const target = s.ships.find((q) => q.id === modelId && q.s !== war.me);
      assert.ok(target, `expected ship with model ${modelId}`);
      for (const q of s.ships) { q.hid = q !== target; if (q !== target && q.f) s.simple(q); }
      const products = [];
      for (const d of distances) {
        target.p = [0, 0, -d]; target.n = [1, 0, 0]; target.up = [0, 1, 0]; target.dead = null; target.hid = false;
        s.put(target); s.rank(); s.swap();
        for (let k = 0; k < 4 && target.busy; k++) await new Promise((r) => setTimeout(r));
        if (target.f) { s.put(target); target.blend = 1; }
        s.draws(1, 1 / 60); s.far.end(s.H);
        for (const F of s.fleets) F.step(1 / 60);
        const { farPx, hullPx, drawnPx } = drawnSpanPx(s, target);
        assert.ok(drawnPx > 0, `${modelId} at ${d}m must be drawn`);
        if (farPx != null && hullPx != null) {
          assert.ok(Math.abs(farPx / hullPx - 1) <= 0.03, `${modelId} at ${d}m farPx (${farPx.toFixed(2)}) vs hullPx (${hullPx.toFixed(2)}) differs > 3%`);
        }
        products.push({ d, drawnPx, prod: drawnPx * d });
      }
      const ref = products.at(-1).prod; // 2 km true hull reference
      for (const { d, drawnPx, prod } of products) {
        const err = Math.abs(prod / ref - 1);
        assert.ok(err <= 0.03, `${modelId} at ${d}m: drawnPx=${drawnPx.toFixed(2)}, drawnPx*d=${prod.toFixed(0)} vs 2km ref ${ref.toFixed(0)} (err ${(err * 100).toFixed(2)}% > 3%)`);
      }
    }
    s.free();
  });

  test('approach at normal speed: no size jump, model & LOD shares step <= 15%/frame at 60 fps, hysteresis & quiet markers work, 0 new programs', async () => {
    const { R, programs } = fakeRenderer();
    const s = makeStage(R, models, 1366, 768);
    await s.warm();
    const countAfterWarm = programs.length;

    const war = new War({ seed: 5, hand: true }), melee = new Melee(war);
    await s.start(war, melee);
    s.cam.position.set(0, 0, 0); s.cam.up.set(0, 1, 0); s.cam.fov = 46; s.cam.lookAt(0, 0, -1000);
    s.cam.updateProjectionMatrix(); s.cam.updateMatrixWorld(); s.cam.matrixWorldInverse.copy(s.cam.matrixWorld).invert();
    s.mapped = 0;

    const DIST = StageMod.DIST;
    assert.ok(DIST, 'big-stage.js must export DIST pixel limits');
    const target = s.ships.find((q) => q.id === 'cngAship2' && q.s.side === 1);
    assert.ok(target, 'expected enemy cngAship2');
    for (const q of s.ships) { q.hid = q !== target; if (q !== target && q.f) s.simple(q); }

    const dt = 1 / 60;
    let d = 55000, t = 1;
    let prevDist = null, prevPx = null, prevBlend = null, prevLodShares = null, prevMark = null;
    let sawCrossFade = false, sawMarkerFull = false, sawMarkerFading = false, sawMarkerGone = false;
    const seenLevels = new Set();
    let maxBlendStep = 0, maxLodStep = 0, maxSizeJumpErr = 0;

    const lodSharesOf = (f, blend) => {
      const sh = [0, 0, 0, 0, 0];
      if (!f || !f.M.visible || blend <= 0) return sh;
      if (f.lod) { sh[f.lod.to] = blend * f.lod.t; sh[f.lod.from] = blend * (1 - f.lod.t); }
      else sh[f.level] = blend;
      return sh;
    };

    while (d >= 2000) {
      target.p = [0, 0, -d]; target.n = [1, 0, 0]; target.up = [0, 1, 0]; target.dead = null; target.hid = false;
      s.put(target); s.rank(); s.swap();
      for (let k = 0; k < 4 && target.busy; k++) await new Promise((r) => setTimeout(r));
      if (target.f) s.put(target);
      s.draws(t, dt); s.far.end(s.H);
      for (const F of s.fleets) F.step(dt);
      R.render(s.scene, s.cam);

      const { drawnPx } = drawnSpanPx(s, target);
      const blend = target.blend;
      const lodShares = lodSharesOf(target.f, blend);
      const markAlpha = s.far.marks.n > 0 ? s.far.marks.a.iA.array[0] : 0;

      if (blend > 0.05 && blend < 0.95) sawCrossFade = true;
      if (target.px <= DIST.markerFull) { assert.ok(markAlpha > 0.99, `marker must be full at px=${target.px.toFixed(1)}`); sawMarkerFull = true; }
      else if (target.px < DIST.markerGone) {
        assert.ok(markAlpha >= 0 && markAlpha < 1, `marker must be fading at px=${target.px.toFixed(1)}, got ${markAlpha}`);
        if (prevMark != null) assert.ok(markAlpha <= prevMark + 1e-6, 'marker must decrease monotonically as ship approaches');
        if (markAlpha > 0.05 && markAlpha < 0.95) sawMarkerFading = true;
      } else { assert.equal(markAlpha, 0, `marker must be gone at px=${target.px.toFixed(1)}`); sawMarkerGone = true; }
      prevMark = markAlpha;
      // Never show marker and readable hull at full strength together
      assert.ok(!(markAlpha > 0.5 && blend > 0.5), 'marker and true hull must never both be at >50% strength');

      if (target.f && blend >= 1) seenLevels.add(target.f.level);

      if (prevDist != null) {
        const expectedRatio = prevDist / d;
        const actualRatio = drawnPx / prevPx;
        const jumpErr = Math.abs(actualRatio / expectedRatio - 1);
        if (jumpErr > maxSizeJumpErr) maxSizeJumpErr = jumpErr;
        assert.ok(jumpErr <= 0.03, `size jumped at d=${d}m: actual ratio ${actualRatio.toFixed(4)} vs expected ${expectedRatio.toFixed(4)}`);

        const bStep = Math.abs(blend - prevBlend);
        if (bStep > maxBlendStep) maxBlendStep = bStep;
        assert.ok(bStep <= 0.15 + 1e-9, `far/hull share stepped ${(bStep * 100).toFixed(1)}% (> 15%) at d=${d}m`);

        // Check effective model share (hull share * LOD share) on EVERY frame, including partial far/hull cross-fade
        for (let l = 0; l < 5; l++) {
          const lStep = Math.abs(lodShares[l] - prevLodShares[l]);
          if (lStep > maxLodStep) maxLodStep = lStep;
          assert.ok(lStep <= 0.15 + 1e-9, `LOD ${l} share stepped ${(lStep * 100).toFixed(1)}% (> 15%) at d=${d}m (blend=${blend.toFixed(2)})`);
        }
      }
      prevDist = d; prevPx = drawnPx; prevBlend = blend; prevLodShares = lodShares;
      d -= RUN * dt;
      t += dt;
    }

    assert.ok(sawCrossFade, 'approach must cross-fade far model into true hull');
    assert.ok(sawMarkerFull && sawMarkerFading && sawMarkerGone, 'quiet marker must be full when tiny, fade smoothly, and disappear before readable ship');
    assert.ok(seenLevels.size >= 3, `expected multiple true-hull LOD levels during approach, saw ${[...seenLevels]}`);
    assert.ok(maxBlendStep <= 0.15 && maxLodStep <= 0.15 && maxSizeJumpErr <= 0.03);

    // Marker shader keeps projected screen centre fixed (scales p.xyz uniformly along ray, never biases only p.z)
    assert.ok(/p\.xyz\s*\*=/.test(s.far.marks.m.material.vertexShader) && !/p\.z\s*\+=/.test(s.far.marks.m.material.vertexShader), 'marker bias must scale view-space xyz uniformly so markers stay centered at screen edges');

    // Marker colors: own blue vs foe red match big-hud.js
    const ally = s.ships.find((q) => q.s.side === 0 && q.s !== war.me);
    assert.ok(ally, 'expected an ally ship');
    ally.hid = false; ally.dead = null; ally.p = [0, 0, -50000];
    target.p = [1000, 0, -50000];
    s.rank(); s.draws(t, dt); s.far.end(s.H);
    assert.ok(s.far.marks.n >= 2, 'both ally and foe far ships get markers');
    const cAlly = [s.far.marks.a.iC.array[0], s.far.marks.a.iC.array[1], s.far.marks.a.iC.array[2]];
    const cFoe = [s.far.marks.a.iC.array[3], s.far.marks.a.iC.array[4], s.far.marks.a.iC.array[5]];
    // blue channel dominates for own side, red channel dominates for foe side
    assert.ok(cAlly[2] > cAlly[0] * 2, `own marker must be blue, got ${cAlly}`);
    assert.ok(cFoe[0] > cFoe[2] * 3, `enemy marker must be red, got ${cFoe}`);

    // Hysteresis margin: oscillating inside [hullOff, hullOn] must never switch back and forth
    ally.hid = true;
    const distForPx = (px) => target.len / (px * Math.tan(s.cam.fov * Math.PI / 360) * 2 / s.H);
    // Start above hullOn so hull is loaded
    target.p = [0, 0, -distForPx(DIST.hullOn + 4)];
    s.rank(); s.swap();
    for (let k = 0; k < 4 && target.busy; k++) await new Promise((r) => setTimeout(r));
    assert.ok(target.want && target.f, 'hull loads above hullOn');
    for (let i = 0; i < 20; i++) {
      const px = i % 2 === 0 ? DIST.hullOff + 1 : DIST.hullOn - 1;
      target.p = [0, 0, -distForPx(px)];
      s.rank(); s.swap();
      assert.equal(target.want, true, `hull must stay wanted inside hysteresis band at px=${px}`);
    }

    // Partial far/hull fade holds current LOD level even if Fleet.bias shifts, then fades LOD smoothly once blend reaches 1
    target.p = [0, 0, -distForPx((DIST.fadeLo + DIST.fadeHi) / 2)];
    s.put(target); s.rank(); s.swap();
    for (let i = 0; i < 4; i++) { s.draws(t + i * dt, dt); for (const F of s.fleets) F.step(dt); }
    assert.ok(target.blend > 0.1 && target.blend < 0.9, `expected partial blend, got ${target.blend}`);
    const heldLevel = target.f.level;
    const oldBias = s.fleets[0].bias;
    s.fleets[0].bias = oldBias * 0.1; // force a much finer desired LOD while blend < 1
    s.draws(t + 5 * dt, dt); for (const F of s.fleets) F.step(dt);
    assert.equal(target.f.level, heldLevel, 'partial far/hull fade must hold LOD level instead of hard-swapping');
    s.fleets[0].bias = oldBias;

    // Destroyed ship in cross-fade band fades far model completely out (goal -> 1) so no intact ghost remains
    target.dead = { v: [0, 0, 0], w: 0, axis: [0, 1, 0], t };
    for (let i = 0; i < 20; i++) s.draws(t + (10 + i) * dt, dt);
    assert.equal(target.blend, 1, 'destroyed wanted hull must reach blend=1 so intact far ghost fades out');
    target.dead = null;

    // Hidden ship with loaded hull clears want & blend, releases hull, and is NOT reloaded by swap()
    target.hid = true;
    s.rank(); s.swap();
    assert.equal(target.want, false, 'hidden ship must clear want');
    assert.equal(target.blend, 0, 'hidden ship must reset blend to 0');
    assert.equal(target.f, null, 'hidden ship must release its hull');
    assert.ok(!target.busy, 'swap() must not immediately reload a hidden ship');
    target.hid = false;

    // Reversing the desired LOD mid-fade must complete cleanly on lod.to and then fade back smoothly (never step > 15%)
    target.p = [0, 0, -distForPx(90)]; target.dead = null; target.hid = false;
    s.put(target); s.rank(); s.swap();
    for (let k = 0; k < 4 && target.busy; k++) await new Promise((r) => setTimeout(r));
    for (let i = 0; i < 20; i++) { s.draws(t + i * dt, dt); for (const F of s.fleets) F.step(dt); }
    assert.equal(target.blend, 1);
    const startLvl = target.f.level;
    s.fleets[0].bias = oldBias * 0.2; // trigger a finer LOD fade
    s.draws(t + 21 * dt, dt); for (const F of s.fleets) F.step(dt);
    assert.ok(target.f.lod && target.f.lod.to < startLvl, 'expected active LOD cross-fade');
    let prevRev = lodSharesOf(target.f, target.blend);
    // Reverse bias mid-fade so far() wants startLvl again before the fade completes
    s.fleets[0].bias = oldBias * 4;
    for (let i = 0; i < 25; i++) {
      s.draws(t + (22 + i) * dt, dt); for (const F of s.fleets) F.step(dt);
      const curRev = lodSharesOf(target.f, target.blend);
      for (let l = 0; l < 5; l++) {
        const step = Math.abs(curRev[l] - prevRev[l]);
        assert.ok(step <= 0.15 + 1e-9, `mid-fade LOD reversal stepped ${(step * 100).toFixed(1)}% (> 15%) on level ${l}`);
      }
      prevRev = curRev;
    }
    s.fleets[0].bias = oldBias;

    // Far engine glow fades smoothly across fadeHi..70 px instead of cutting off in one frame at 60 px
    let prevJet = null;
    for (const px of [48, 54, 60, 66, 72]) {
      target.p = [0, 0, -distForPx(px)];
      s.rank(); s.draws(t, dt);
      const k = s.far.jets.n > 0 ? s.far.jets.a.iK.array[1] : 0;
      if (prevJet != null) assert.ok(k <= prevJet + 1e-6 && prevJet - k < 0.35, `far jet jumped at px=${px}: ${prevJet} -> ${k}`);
      prevJet = k;
    }
    assert.equal(prevJet, 0, 'far engine glow must reach 0 by 72 px');

    // Drop below hullOff, fade blend out, release hull, then oscillate inside band: must stay NOT wanted
    target.p = [0, 0, -distForPx(DIST.hullOff - 2)];
    for (let i = 0; i < 25; i++) { s.rank(); s.draws(t + i * dt, dt); for (const F of s.fleets) F.step(dt); s.swap(); }
    assert.equal(target.want, false, 'hull drops below hullOff');
    assert.equal(target.f, null, 'hull is released after blend reaches 0');
    for (let i = 0; i < 20; i++) {
      const px = i % 2 === 0 ? DIST.hullOff + 1 : DIST.hullOn - 1;
      target.p = [0, 0, -distForPx(px)];
      s.rank(); s.swap();
      assert.equal(target.want, false, `hull must stay off inside hysteresis band at px=${px}`);
    }

    assert.equal(programs.length, countAfterWarm, 'approach, cross-fades, markers, and LOD switches must build 0 new shader programs');
    s.free();
  });
}
