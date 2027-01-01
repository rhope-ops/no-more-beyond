// Photoreal 3D WebGL stage for Job 17: After the Fight & Eject sequence.
// Uses real painted faction ship models (game-models.js + livery.js), real sky/lighting (stage.js),
// and jagged torn hull breaks with cooling embers (lock-wear.js). No toy boxes, no vanishing wrecks.
import { THREE, SUN, makeSky, addLights, starlight, lens } from './stage.js';
import { model } from './game-models.js';
import { paintShip } from './livery.js';
import { clear } from './lock-clear.js';
import { Wear } from './lock-wear.js';
import { endOf } from './lock-ends.js';
import { living } from './lock-flesh.js';
import { FLEETS, fleetOf } from './lock-fleets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const PAINTED = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic'];
const DIM = { jsn: 0.35 };

function splitModelId(id) {
  const s = String(id || 'exuPship2');
  return [s.slice(0, 3), s[3] || 'P', s.slice(4) || 'ship2'];
}

function makeGlowTex(inner = '#ffffff', mid = 'rgba(255,255,255,0.65)') {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = c.getContext('2d');
  const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, inner);
  q.addColorStop(0.24, mid);
  q.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

async function loadPaintedShip(modelId) {
  const [f, l, k] = splitModelId(modelId);
  try {
    const g = await model(f, l, k);
    const { u } = g.userData.parts?.find((p) => p.mat)?.mat?.userData || {};
    if (DIM[f] && u?.uRim && !g.userData.dim) {
      g.userData.dim = true;
      u.uRim.value.multiplyScalar(DIM[f]);
    }
    if (PAINTED.includes(f)) await paintShip(g, { fleet: f, set: l, key: k, seed: 1, big: true });
    return { g, fleet: f, len: g.userData.len || 360, box: g.userData.box };
  } catch (e) {
    console.warn('AftermathStage fallback for', modelId, e?.message || e);
    const g = await model('exu', 'P', 'ship1');
    return { g, fleet: 'exu', len: g.userData.len || 240, box: g.userData.box };
  }
}

export class AftermathStage {
  constructor(canvas, { mode = 'aftermath', soft = false } = {}) {
    this.canvas = canvas;
    this.mode = mode;
    this.soft = soft;
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: !soft, powerPreference: 'high-performance' });
    const S = this.S = new THREE.Scene();
    lens(R, null, { exposure: 1.38 });
    R.setPixelRatio(soft ? 1 : Math.min(1.6, devicePixelRatio || 1));
    makeSky(R, S, { size: soft ? 512 : 1024, stars: soft ? 3200 : 5200, dust: 0.24 });
    const L = addLights(S, soft ? 512 : 1024);
    L.sun.castShadow = false;
    L.sun.position.copy(SUN).multiplyScalar(2400);
    this.L = L;
    starlight(S, L, { star: '#fff4e4', power: 8.0, fill: { colour: '#324d66', power: 0.72 }, air: '#091119', mirror: 0.28 });

    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 2, 2.5e5);
    this.eye = { yaw: 0.62, pit: 0.22, d: 680 };
    this.target = V(0, 0, 0);
    this.goalTarget = V(0, 0, 0);
    this.goalDist = 680;
    this.noise = null;
    this.wears = [];
    this.wreckObjs = [];
    this.ownObj = null;
    this.debris = [];
    this.evaObjs = [];
    this.repairObjs = [];
    this.podObj = null;
    this.visitorObj = null;
    this.survivorSprites = [];
    this.clock = 0;
    this.W = 0;
    this.H = 0;
    this.disposed = false;

    this.dotTex = makeGlowTex('#ffffff', 'rgba(255,255,255,0.75)');
    this.lineMatCut = new THREE.LineBasicMaterial({ color: 0xffc86a, transparent: true, opacity: 0.92, depthWrite: false });
    this.lineMatCarry = new THREE.LineBasicMaterial({ color: 0x70bcff, transparent: true, opacity: 0.85, depthWrite: false });
    this.lineMatWeld = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.95, depthWrite: false });
    this.debrisMat = new THREE.MeshStandardMaterial({ color: 0x454c56, metalness: 0.78, roughness: 0.48, emissive: 0x160a05, emissiveIntensity: 0.18 });
    this.debrisGeo = new THREE.BoxGeometry(1, 0.22, 0.65);

    this._buildEvaAndRepairPools();
    this._buildEscapePod();
  }

  _makeSuitMesh(color = 0xd2dce4) {
    const g = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.62 });
    const pack = new THREE.MeshStandardMaterial({ color: 0x3b4652, metalness: 0.6, roughness: 0.45 });
    const visor = new THREE.MeshBasicMaterial({ color: 0x9fd6ff });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 1.4), suit);
    g.add(torso);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), suit);
    helm.position.y = 2.15;
    g.add(helm);
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), visor);
    v.position.set(0, 2.18, 0.58);
    g.add(v);
    const bp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 1.1), pack);
    bp.position.set(0, 0.2, -1.15);
    g.add(bp);
    const legGeo = new THREE.BoxGeometry(0.75, 2.2, 0.9);
    const l1 = new THREE.Mesh(legGeo, suit); l1.position.set(-0.55, -2.5, 0); g.add(l1);
    const l2 = new THREE.Mesh(legGeo, suit); l2.position.set(0.55, -2.5, 0.2); g.add(l2);
    const armGeo = new THREE.BoxGeometry(0.55, 2.0, 0.65);
    const a1 = new THREE.Mesh(armGeo, suit); a1.position.set(-1.45, 0.4, 0.5); a1.rotation.x = -0.9; g.add(a1);
    const a2 = new THREE.Mesh(armGeo, suit); a2.position.set(1.45, 0.4, 0.5); a2.rotation.x = -0.9; g.add(a2);
    g.scale.setScalar(2.6);
    return g;
  }

  _buildEvaAndRepairPools() {
    const mkLine = (mat) => {
      const geo = new THREE.BufferGeometry().setFromPoints([V(), V()]);
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.S.add(line);
      return line;
    };
    for (let i = 0; i < 4; i++) {
      const figure = this._makeSuitMesh(0xd4dde5);
      figure.visible = false;
      this.S.add(figure);
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 4.2, 5.2),
        new THREE.MeshStandardMaterial({ color: 0xb8964e, metalness: 0.72, roughness: 0.36 }),
      );
      crate.visible = false;
      this.S.add(crate);
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.dotTex, color: 0xffd27a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      }));
      spark.visible = false;
      this.S.add(spark);
      this.evaObjs.push({ suit: figure, crate, spark, beam: mkLine(this.lineMatCut), tether: mkLine(this.lineMatCarry) });
    }
    for (let i = 0; i < 6; i++) {
      const figure = this._makeSuitMesh(0xe0c888);
      figure.scale.setScalar(2.2);
      figure.visible = false;
      this.S.add(figure);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.dotTex, color: 0xffe2a0, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      }));
      s.visible = false;
      this.S.add(s);
      const arc = mkLine(this.lineMatWeld);
      this.repairObjs.push({ figure, light: s, arc });
    }
  }

  _buildEscapePod() {
    // Sleek metallic escape capsule with crisp surface detail, subdued thruster flame, and compact beacon
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d8, metalness: 0.72, roughness: 0.32 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x2a5478, metalness: 0.55, roughness: 0.42 });
    const hatchMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.85, roughness: 0.32 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 16, 14), hullMat);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 8.0;
    g.add(nose);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.35, 2.8, 14), bandMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = 2.0;
    g.add(collar);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.6), new THREE.MeshBasicMaterial({ color: 0x9fd6ff }));
    win.position.set(5.4, 2.2, 2.8);
    g.add(win);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.3, 2.8, 12), hatchMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.x = -9.0;
    g.add(nozzle);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.dotTex, color: 0x70bcff, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    }));
    beacon.scale.setScalar(14);
    beacon.position.set(2.0, 5.8, 0);
    g.add(beacon);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.dotTex, color: 0x9fd6ff, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    }));
    flame.scale.set(22, 8, 1);
    flame.position.set(-14, 0, 0);
    g.add(flame);
    g.scale.setScalar(1.65);
    g.visible = false;
    this.S.add(g);
    this.podObj = { g, beacon, flame };
  }

  _clearShips() {
    for (const w of this.wears) w.free?.();
    this.wears = [];
    for (const o of this.wreckObjs) this.S.remove(o.root);
    this.wreckObjs = [];
    if (this.ownObj) { this.S.remove(this.ownObj.root); this.ownObj = null; }
    for (const d of this.debris) this.S.remove(d.m);
    this.debris = [];
    for (const sp of this.survivorSprites) this.S.remove(sp.m);
    this.survivorSprites = [];
    if (this.visitorObj) { this.S.remove(this.visitorObj.root); this.visitorObj = null; }
  }

  _makeBrokenShip(loaded, { disabled = false, fleet = 'gfd', seed = 1, soot = 0.68 } = {}) {
    const inst = loaded.g.userData.instance();
    inst.burn?.(0, 0); // dead/disabled ships have no live engine plumes
    const root = new THREE.Group();
    root.add(inst.g);
    this.S.add(root);
    this.noise = clear(inst.g, this.noise);
    const A = { g: inst.g, mat: inst.mat, box: loaded.box, len: loaded.len, u: loaded.g.userData };
    const wear = new Wear(A, this.S, living(fleet));
    const X = endOf(fleet);
    wear.burns(X.ember, X.fire);
    wear.u.uPlain.value = fleet === 'cng' ? 1 : 0;
    wear.soot = soot;
    wear.deep = !this.soft;
    this.wears.push(wear);

    let pieces = [inst.g];
    if (!disabled) {
      // Split ship into 2 tangible jagged broken halves drifting apart with cooling torn bulkheads
      const n = V(1, 0.18 * Math.sin(seed * 3.1), 0.12 * Math.cos(seed * 2.3)).normalize();
      const d = loaded.len * 0.04 * Math.sin(seed * 1.7);
      wear.ruin = true;
      wear.u.uEdge.value.set(...X.edge).multiplyScalar(0.75);
      wear.u.uEmber.value.set(...X.ember).multiplyScalar(0.65);
      wear.u.uFire.value.set(...X.fire).multiplyScalar(0.32);
      wear.cut(3, n, d, wear.jag(X.jag || 4));
      const p2 = wear.piece(3);
      wear.trim();
      wear.join();
      wear.join(p2);
      wear.u.uCold.value = [3.5, 3.5, 3.5, 2.2];
      p2.u.uCold.value = [3.5, 3.5, 3.5, 2.2];
      p2.G.parent?.remove(p2.G);
      root.add(p2.G);
      inst.g.position.set(-loaded.len * 0.09, -loaded.len * 0.02, -loaded.len * 0.03);
      inst.g.rotation.set(0.08, -0.06, 0.12);
      p2.G.position.set(loaded.len * 0.14, loaded.len * 0.04, loaded.len * 0.05);
      p2.G.rotation.set(-0.14, 0.18, -0.09);
      pieces = [inst.g, p2.G];

      // Subtle scatter of real hull plate fragments near the break seam
      const fCount = this.soft ? 6 : 10;
      for (let i = 0; i < fCount; i++) {
        const m = new THREE.Mesh(this.debrisGeo, this.debrisMat);
        const s = (loaded.len * 0.018) * (0.6 + ((i * 37 + seed) % 10) * 0.14);
        m.scale.set(s * 1.4, s, s * 0.9);
        const a = (i / fCount) * Math.PI * 2 + seed;
        const r = loaded.len * (0.14 + (i % 3) * 0.1);
        m.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * r * 0.35, Math.sin(a) * r * 0.8);
        m.rotation.set(a, a * 0.7, a * 1.3);
        root.add(m);
        this.debris.push({ m, spin: 0.18 + (i % 4) * 0.08 });
      }
    } else {
      // Disabled wreck stays whole, dark and sooted, slowly listing
      wear.dead = 0.88;
      wear.soot = Math.min(0.65, soot * 0.72);
      inst.g.rotation.set(0.11, 0.05, 0.18);
    }
    return { root, inst, wear, pieces, len: loaded.len, fleet, disabled };
  }

  async loadAftermath(af) {
    this._clearShips();
    this.mode = 'aftermath';
    this.podObj.g.visible = false;
    this.af = af;

    // Load player own ship + every defeated wreck in parallel cache
    const ids = [af.ownModel, ...af.wrecks.map((w) => w.model)];
    const unique = [...new Set(ids)];
    const loadedMap = new Map();
    await Promise.all(unique.map(async (id) => loadedMap.set(id, await loadPaintedShip(id))));

    // Own ship (intact, damaged soot reflecting hullFrac)
    const ownL = loadedMap.get(af.ownModel);
    const ownInst = ownL.g.userData.instance();
    const ownRoot = new THREE.Group();
    ownRoot.add(ownInst.g);
    this.S.add(ownRoot);
    this.noise = clear(ownInst.g, this.noise);
    const ownWear = new Wear({ g: ownInst.g, mat: ownInst.mat, box: ownL.box, len: ownL.len, u: ownL.g.userData }, this.S, living(af.ownFleet));
    const Xo = endOf(af.ownFleet);
    ownWear.burns(Xo.ember, Xo.fire);
    ownWear.soot = clamp((0.92 - af.hullFrac) * 0.9, 0, 0.82);
    ownWear.deep = !this.soft;
    this.wears.push(ownWear);
    const firstW = af.wrecks[0];
    ownRoot.position.set((firstW?.pos[0] || 0) - ownL.len * 0.55, (firstW?.pos[1] || 0) - ownL.len * 0.16, (firstW?.pos[2] || 0) + ownL.len * 0.92);
    ownRoot.rotation.y = 0.52;
    this.ownObj = { root: ownRoot, inst: ownInst, wear: ownWear, len: ownL.len, goalPos: ownRoot.position.clone() };

    // Wrecks — real broken hulls drifting in space
    for (let i = 0; i < af.wrecks.length; i++) {
      const w = af.wrecks[i];
      const L = loadedMap.get(w.model);
      const obj = this._makeBrokenShip(L, { disabled: w.disabled, fleet: w.fleet, seed: i * 17 + af.seed, soot: w.disabled ? 0.55 : 0.72 });
      obj.root.position.set(w.pos[0], w.pos[1], w.pos[2]);
      obj.root.rotation.set(w.rot[0], w.rot[1], w.rot[2]);
      obj.id = w.id;
      obj.data = w;
      obj.basePos = V(w.pos[0], w.pos[1], w.pos[2]);
      this.wreckObjs.push(obj);

      // Blinking teal survivor pod beacon if survivors remain aboard
      const survSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.dotTex, color: 0x48e2d0, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      }));
      survSprite.scale.setScalar(w.len * 0.085);
      survSprite.position.set(w.pos[0] + w.len * 0.18, w.pos[1] + w.len * 0.1, w.pos[2] + w.len * 0.12);
      survSprite.visible = w.survivors.some((s) => !s.rescued);
      this.S.add(survSprite);
      this.survivorSprites.push({ m: survSprite, id: w.id });
    }

    // Distant hostile/neutral arrival ship sprite when visitor triggers
    const visRoot = new THREE.Group();
    const visLight = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.dotTex, color: 0xff6854, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    }));
    visLight.scale.setScalar(180);
    visRoot.add(visLight);
    visRoot.visible = false;
    this.S.add(visRoot);
    this.visitorObj = { root: visRoot, light: visLight };

    this.focus(af.selectedId, true);
  }

  async loadEject({ ownModel = 'exuPship2', ownFleet = 'exu', outcome = 'rescued', byFleet = 'exu', seed = 1 } = {}) {
    this._clearShips();
    this.mode = 'eject';
    this.ejectOutcome = outcome;
    this.ejectTime = 0;

    const ownL = await loadPaintedShip(ownModel);
    const broken = this._makeBrokenShip(ownL, { disabled: false, fleet: ownFleet, seed, soot: 0.84 });
    broken.root.position.set(ownL.len * 0.24, -ownL.len * 0.04, -ownL.len * 0.28);
    broken.root.rotation.set(0.18, -0.45, 0.14);
    this.ownObj = broken;

    this.podObj.g.visible = true;
    this.podObj.g.position.set(ownL.len * 0.05, ownL.len * 0.05, ownL.len * 0.22);
    this.podObj.g.rotation.set(0.05, 2.35, -0.06);

    // Real painted vessel of the picking-up faction (never a blurry placeholder orb!)
    const pickerModel = FLEETS[byFleet]?.small?.[0] || (outcome === 'rescued' ? 'exuPship1' : 'gfdAship1');
    const visL = await loadPaintedShip(pickerModel);
    const visInst = visL.g.userData.instance();
    visInst.burn?.(0.28, 0);
    const visRoot = new THREE.Group();
    visRoot.add(visInst.g);
    this.noise = clear(visInst.g, this.noise);
    visRoot.position.set(outcome === 'rescued' ? -ownL.len * 0.42 : ownL.len * 0.56, ownL.len * 0.34, -ownL.len * 0.58);
    visRoot.rotation.set(0.08, outcome === 'rescued' ? -0.45 : -2.35, 0.04);
    this.S.add(visRoot);
    this.visitorObj = { root: visRoot, inst: visInst, len: visL.len };

    this.target.set(ownL.len * 0.04, ownL.len * 0.04, -ownL.len * 0.14);
    this.goalTarget.copy(this.target);
    this.eye.yaw = 0.24;
    this.eye.pit = 0.15;
    this.eye.d = this.goalDist = ownL.len * 1.38;
  }

  focus(targetId, snap = false) {
    if (this.mode !== 'aftermath' || !this.ownObj) return;
    const ownLen = this.ownObj.len || 400;
    if (targetId === 'own') {
      this.goalTarget.copy(this.ownObj.root.position);
      this.goalDist = ownLen * 1.95;
      if (snap) { this.target.copy(this.goalTarget); this.eye.d = this.goalDist; }
      return;
    }
    const w = this.wreckObjs.find((o) => o.id === targetId) || this.wreckObjs[0];
    if (!w) return;
    const mid = w.root.position.clone().addScaledVector(V(-0.55, -0.14, 0.85), Math.max(w.len, ownLen) * 0.36);
    this.ownObj.goalPos.set(
      w.root.position.x - ownLen * 0.56,
      w.root.position.y - ownLen * 0.14,
      w.root.position.z + ownLen * 0.90,
    );
    this.goalTarget.copy(mid);
    this.goalDist = Math.max(w.len, ownLen) * 2.25;
    if (snap) {
      this.ownObj.root.position.copy(this.ownObj.goalPos);
      this.target.copy(this.goalTarget);
      this.eye.d = this.goalDist;
    }
  }

  drag(dx, dy) {
    this.eye.yaw -= dx * 0.0055;
    this.eye.pit = clamp(this.eye.pit + dy * 0.0045, -1.1, 1.1);
  }

  zoom(delta) {
    this.goalDist = clamp(this.goalDist * (delta > 0 ? 1.1 : 0.91), 220, 4200);
  }

  project(posArr) {
    const v = V(posArr[0], posArr[1], posArr[2]).project(this.cam);
    return {
      x: (v.x * 0.5 + 0.5) * this.W,
      y: (0.5 - v.y * 0.5) * this.H,
      front: v.z < 1 && v.z > -1,
    };
  }

  _updateLine(line, a, b) {
    const attr = line.geometry.getAttribute('position');
    attr.setXYZ(0, a.x, a.y, a.z);
    attr.setXYZ(1, b.x, b.y, b.z);
    attr.needsUpdate = true;
  }

  render(dt = 0.016) {
    if (this.disposed) return;
    const d = Math.min(0.1, Math.max(0, dt));
    this.clock += d;
    const W = this.canvas.clientWidth || innerWidth;
    const H = this.canvas.clientHeight || innerHeight;
    if (W !== this.W || H !== this.H) {
      this.W = W;
      this.H = H;
      this.R.setSize(W, H, false);
      this.cam.aspect = W / Math.max(1, H);
      this.cam.updateProjectionMatrix();
    }

    // Software fallback pacing (never throttles real GPU): prevents main-thread starvation on SwiftShader
    if (this.soft) {
      const nowMs = performance.now();
      if (this._softLast && nowMs - this._softLast < 140) return;
      this._softLast = nowMs;
    }

    // Smooth camera & ship drift
    const k = 1 - Math.exp(-d * 3.8);
    this.target.lerp(this.goalTarget, k);
    this.eye.d += (this.goalDist - this.eye.d) * k;

    if (this.mode === 'aftermath' && this.af && this.ownObj) {
      // Gentle own-ship flight toward selected wreck; kill main plumes whenever crew are outside on EVA/repair
      this.ownObj.root.position.lerp(this.ownObj.goalPos, 1 - Math.exp(-d * 2.4));
      const moving = this.ownObj.root.position.distanceTo(this.ownObj.goalPos) > 12;
      this.ownObj.inst?.burn?.(moving && !this.af.eva && !this.af.repair ? 0.35 : 0, this.clock);
      // Real hull damage: soot + visible scorched impact breaches proportional to (1 - hullFrac), closing as repaired!
      const dmg = clamp(1 - this.af.hullFrac, 0, 1);
      this.ownObj.wear.soot = clamp(dmg * 1.15, 0, 0.88);
      const Lown = this.ownObj.len || 420;
      const holeSpots = [
        [0.18, 0.03, 0.06],
        [-0.08, 0.025, 0.065],
        [0.04, -0.02, 0.07],
        [-0.22, 0.03, 0.055],
      ];
      for (let hi = 0; hi < holeSpots.length; hi++) {
        const [fx, fy, fz] = holeSpots[hi];
        const r = dmg > 0.08 + hi * 0.14 ? Lown * (0.042 + dmg * 0.032) : 0;
        this.ownObj.wear.u.uHit.value[hi].set(fx * Lown, fy * Lown, fz * Lown, r);
        this.ownObj.wear.u.uAge.value[hi] = this.af.repair ? 3.8 : 8.5; // cool dark steel, subtle embers — never lava!
      }

      // Slowly drift & tumble every wreck in place — never vanishing
      for (const w of this.wreckObjs) {
        const s = w.data.spin;
        w.root.rotation.x += s[0] * d * 0.5;
        w.root.rotation.y += s[1] * d * 0.4;
        w.root.rotation.z += s[2] * d * 0.3;
        if (!w.disabled && w.pieces[1]) {
          w.pieces[1].position.x += d * 0.4;
          if (w.pieces[1].position.x > w.len * 0.34) w.pieces[1].position.x = w.len * 0.34;
        }
      }
      for (const db of this.debris) db.m.rotation.x += db.spin * d;

      // Survivor beacons blink softly
      for (const sp of this.survivorSprites) {
        const wd = this.af.wrecks.find((q) => q.id === sp.id);
        const wObj = this.wreckObjs.find((q) => q.id === sp.id);
        sp.m.visible = !!(wd && wd.survivors.some((s) => !s.rescued));
        if (sp.m.visible && wObj) {
          sp.m.position.set(wObj.root.position.x + wObj.len * 0.16, wObj.root.position.y + wObj.len * 0.1, wObj.root.position.z + wObj.len * 0.1);
          const p = 0.65 + 0.35 * Math.sin(this.clock * 4.2 + wObj.len);
          sp.m.scale.setScalar(wObj.len * 0.07 * p);
        }
      }

      // 3D suited EVA crew anchored directly on wreck piece surface + cutting spark contact + carrying crate to own ship
      const eva = this.af.eva;
      const evaW = eva && this.wreckObjs.find((q) => q.id === eva.wreckId);
      // Pull camera closer ONCE when cutting starts (never overwrites user wheel zoom every frame!)
      const isCutting = !!(eva && evaW && eva.phase === 'cutting');
      if (isCutting && this._evaZoomed !== eva.moduleId) {
        this._evaZoomed = eva.moduleId;
        this.goalTarget.copy(evaW.root.position);
        this.goalDist = Math.max(evaW.len * 1.18, 420);
      } else if (!isCutting && this._evaZoomed) {
        this._evaZoomed = null;
        this.focus(this.af.selectedId);
      }
      const speedMul = this.af.timeLapsing ? 3.2 : 1.0;
      for (let i = 0; i < this.evaObjs.length; i++) {
        const e = this.evaObjs[i];
        const show = !!(eva && evaW && i < Math.max(1, eva.workers.length));
        e.suit.visible = show;
        e.crate.visible = show && eva.phase === 'carrying';
        e.spark.visible = show && eva.phase === 'cutting';
        e.beam.visible = show && eva.phase === 'cutting';
        e.tether.visible = show && (eva.phase === 'carrying' || eva.phase === 'returning');
        if (!show) continue;
        evaW.root.updateMatrixWorld(true);
        const ownP = this.ownObj.root.position;
        const piece = (i % 2 === 1 && evaW.pieces[1]) ? evaW.pieces[1] : evaW.pieces[0];
        const pCenter = piece.getWorldPosition(V());
        const ph = this.clock * speedMul + i * 1.7;
        const cutPt = pCenter.clone().add(V((i - 1) * evaW.len * 0.045, evaW.len * 0.02, evaW.len * 0.032));
        const airlock = ownP.clone().add(V(Lown * 0.12, Lown * 0.03, Lown * 0.02));
        if (eva.phase === 'cutting') {
          const suitP = cutPt.clone().add(V(Math.sin(ph) * 8, 12 + Math.cos(ph * 1.3) * 4, 24));
          e.suit.position.copy(suitP);
          e.suit.scale.setScalar(3.3);
          e.suit.lookAt(cutPt);
          e.spark.position.copy(cutPt);
          e.spark.scale.setScalar(34 * (0.55 + 0.45 * Math.abs(Math.sin(ph * 9.0 + i))));
          this._updateLine(e.beam, suitP, cutPt);
        } else {
          const u = eva.phase === 'carrying' ? eva.progress : 1 - eva.progress * 0.85;
          const suitP = cutPt.clone().lerp(airlock, clamp(u, 0.05, 0.95));
          e.suit.position.copy(suitP);
          e.suit.scale.setScalar(2.8);
          e.suit.lookAt(airlock);
          e.crate.position.copy(suitP).add(V(0, -10, 6));
          e.crate.rotation.y += d * 0.7;
          this._updateLine(e.tether, suitP, airlock);
        }
      }

      // 3D suited repair crews + weld sparks hugging the exact damaged breach points on the own ship hull
      const rep = this.af.repair;
      for (let i = 0; i < this.repairObjs.length; i++) {
        const ro = this.repairObjs[i];
        const show = !!(rep && i < holeSpots.length);
        ro.figure.visible = show;
        ro.light.visible = show;
        ro.arc.visible = show;
        if (!show) continue;
        this.ownObj.root.updateMatrixWorld(true);
        const [fx, fy, fz] = holeSpots[i];
        const breach = V(fx * Lown, fy * Lown, fz * Lown).applyMatrix4(this.ownObj.root.matrixWorld);
        const ph = this.clock * 6.5 + i * 1.5;
        const worker = breach.clone().add(V(Math.sin(ph * 0.4) * 6, 12, 16));
        ro.figure.position.copy(worker);
        ro.figure.lookAt(breach);
        ro.light.position.copy(breach);
        ro.light.scale.setScalar(22 * (0.45 + 0.55 * Math.abs(Math.sin(ph * 5.3))));
        this._updateLine(ro.arc, worker, breach);
      }

      // Incoming visitor warning flare
      if (this.visitorObj?.light) {
        this.visitorObj.root.visible = !!this.af.visitor;
        if (this.af.visitor) {
          const w0 = this.wreckObjs[0]?.root.position || V();
          const pulse = 0.72 + 0.28 * Math.sin(this.clock * 5.5);
          this.visitorObj.root.position.set(w0.x + 1650, w0.y + 300, w0.z - 1900);
          this.visitorObj.light.scale.setScalar(180 * pulse);
        }
      }
    } else if (this.mode === 'eject' && this.ownObj && this.podObj) {
      this.ejectTime = (this.ejectTime || 0) + d;
      const t = this.ejectTime;
      const L = this.ownObj.len || 420;
      if (this.ownObj.pieces[1]) {
        this.ownObj.pieces[1].position.set(L * (0.14 + Math.min(0.20, t * 0.02)), L * 0.02, 0);
      }
      this.ownObj.root.rotation.y += d * 0.02;
      this.ownObj.root.rotation.x += d * 0.01;
      const dist = Math.min(L * 0.58, t * 24 + 28);
      this.podObj.g.position.set(
        L * 0.05 - dist * 0.55,
        L * 0.05 + Math.sin(t * 0.5) * 6 + dist * 0.12,
        L * 0.22 + dist * 0.25,
      );
      this.podObj.g.rotation.y = 2.45 + Math.sin(t * 0.35) * 0.06;
      this.podObj.beacon.scale.setScalar(12 + 8 * Math.max(0, Math.sin(t * 5.2)));
      this.podObj.flame.scale.set(18 + 9 * Math.sin(t * 17), 7, 1);
      if (this.visitorObj?.inst) {
        const appr = Math.max(0.72, 1.0 - t * 0.03);
        this.visitorObj.root.position.set(
          (this.ejectOutcome === 'rescued' ? -L * 0.42 : L * 0.56) * appr,
          L * 0.34,
          -L * 0.58 * appr,
        );
        this.visitorObj.inst.burn?.(0.28, this.clock);
      }
    }

    const { yaw, pit, d: dist } = this.eye;
    this.cam.position.set(
      this.target.x + Math.sin(yaw) * Math.cos(pit) * dist,
      this.target.y + Math.sin(pit) * dist,
      this.target.z + Math.cos(yaw) * Math.cos(pit) * dist,
    );
    this.cam.lookAt(this.target);
    this.L.sun.target.position.copy(this.target);
    this.L.sun.target.updateMatrixWorld();
    const pix = (2 * Math.tan((this.cam.fov * Math.PI) / 360)) / Math.max(1, this.H || 810);
    for (const w of this.wears) w.eye(this.cam.position, pix);

    this.R.render(this.S, this.cam);
  }

  free() {
    this.disposed = true;
    this._clearShips();
    this.dotTex?.dispose?.();
    this.lineMatCut?.dispose?.();
    this.lineMatCarry?.dispose?.();
    this.lineMatWeld?.dispose?.();
    this.debrisMat?.dispose?.();
    this.debrisGeo?.dispose?.();
    this.R?.dispose?.();
  }
}

void FLEETS; void fleetOf;
