// Takes ships and people of the game out of its own files, for lives.py. Real three is not needed: --three is any module with its maths (geometry, matrices)
//   node export.mjs <out> <three.mjs> ship exu/P/role1 …        <out>/exu-P-role1.f32: 13 numbers for each corner: place 3, normal 3, colour 3, mat 4 (rough, metal, glow, kind; see M in kit.js)
//   node export.mjs <out> <three.mjs> yard exu/K/colony1 …     the same numbers for a ship or a colony, without three's scene; and <out>/exu-K-colony1.json: its land and glass, that the game draws with shaders of their own
//   node export.mjs <out> <three.mjs> suit name:exu:suit:work:.2:{…} …   <out>/name.f32: a person in the suit of the game (body-exu.js) in one pose (body-move.js: stand, magnetWalk, lope, work), same numbers
//   node export.mjs <out> <three.mjs> rig exu:rig1 …            <out>/exu-rig1.f32: a walking machine (rig-exu.js), same numbers
//   node export.mjs <out> <three.mjs> man  m1:standA:.3:{…} …   <out>/man-0.json and .f32: 15 numbers for each corner: place 3, turn 9, uv 2, part. The last piece: options of Rig.solve() (human-act.js)
import './shim.mjs'; import fs from 'node:fs'; import { register } from 'node:module'; import { resolve, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const [out, three, what, ...list] = process.argv.slice(2), GAME = resolve(dirname(fileURLToPath(import.meta.url)), '../../previews/westerlund') + '/', T3 = pathToFileURL(resolve(three)).href; fs.mkdirSync(out, { recursive: true });
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) { return s === 'three' || s.startsWith('three/addons/') ? { url: ${JSON.stringify(T3)}, shortCircuit: true } : next(s, c); }`));
const save = (name, a) => fs.writeFileSync(`${out}/${name}`, Buffer.from(Float32Array.from(a).buffer));
if (what === 'ship') {
  const { model } = await import(GAME + 'game-models.js'), T = await import(T3);
  for (const id of list) {
    const G = await model(...id.split('/')), u = G.userData, g = u.instance().g, a = [], v = new T.Vector3(), n = new T.Vector3(); g.updateMatrixWorld(true);
    g.traverse((o) => { const q = o.geometry; if (!o.isMesh || !o.visible || !q?.attributes.mat || o.material?.isShaderMaterial || (o.material?.type ?? o.material?.constructor?.name) === 'ShaderMaterial') return; const { position: P, normal: N, color: C, mat: A } = q.attributes, I = q.index, L = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { const m = new T.Matrix4(); o.getMatrixAt(i, m); return o.matrixWorld.clone().multiply(m); }) : [o.matrixWorld];
      for (const X of L) { const R = new T.Matrix3().getNormalMatrix(X); for (let i = 0; i < (I ? I.count : P.count); i++) { const j = I ? I.array[i] : i; v.set(P.getX(j), P.getY(j), P.getZ(j)).applyMatrix4(X); n.set(N.getX(j), N.getY(j), N.getZ(j)).applyMatrix3(R).normalize(); a.push(v.x, v.y, v.z, n.x, n.y, n.z); for (let c = 0; c < 3; c++) a.push(C.array[j * C.itemSize + c]); for (let c = 0; c < 4; c++) a.push(A.array[j * 4 + c]); } } });
    save(`${id.replace(/\//g, '-')}.f32`, a); console.log(id, u.name, `${Math.round(u.len)} m`, a.length / 39, 'triangles');
  }
} else if (what === 'yard') {
  const { Yard } = await import(GAME + 'yard.js'), { fleet } = await import(GAME + 'game-models.js');
  for (const id of list) {
    const [f, l, k] = id.split('/'), m = l === 'K' ? { ...(await fleet(f, 'A')), models: { K: (await import(`${GAME}colony-${f}.js`)).colonies } } : await fleet(f, l), y = new Yard(m.pal, 'ABRKYD'.indexOf(l) * 31 + k.length * 7 + (+k.slice(-1) || 0) + 3), a = []; m.models[l][k][2](y);
    for (const p of y.all) for (let i = 0; i < p.pos.length / 3; i++) for (const [q, n] of [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4]]) for (let j = 0; j < n; j++) a.push(p[q][i * n + j]);
    const name = id.replace(/\//g, '-'); save(`${name}.f32`, a); fs.writeFileSync(`${out}/${name}-parts.json`, JSON.stringify(y.all.map((p) => p.pos.length / 9))); fs.writeFileSync(`${out}/${name}.json`, JSON.stringify((y.info.extra || []).map(({ part, m, ...e }) => ({ ...e, m: m.elements })))); console.log(id, m.models[l][k][0], a.length / 39, 'triangles');
  }
} else if (what === 'suit') {
  const { bake, Maker } = await import(GAME + 'body.js'), B = await import(GAME + 'body-move.js'), { Kit } = await import(GAME + 'kit.js'); Maker.prototype.build = function () { return this; }; // the unbent shape is enough
  for (const one of list) { const [name, fleet, body, pose, t, ...rest] = one.split(':'), mk = await (await import(`${GAME}body-${fleet}.js`)).bodies[body](), k = new Kit(mk.pal), a = []; bake(k, mk, B[pose](+t, mk.spec, rest.length ? JSON.parse(rest.join(':')) : {}));
    for (let i = 0; i < k.pos.length / 3; i++) a.push(...k.pos.slice(i * 3, i * 3 + 3), ...k.nor.slice(i * 3, i * 3 + 3), ...k.col.slice(i * 3, i * 3 + 3), ...k.mat.slice(i * 4, i * 4 + 4)); save(`${name}.f32`, a); console.log(name, a.length / 39, 'triangles'); }
} else if (what === 'rig') {
  const { Yard } = await import(GAME + 'yard.js');
  for (const one of list) { const [fleet, key] = one.split(':'), m = await import(`${GAME}rig-${fleet}.js`), k = new Yard(m.pal, 161), a = []; m.models.P[key][2](k);
    for (let i = 0; i < k.pos.length / 3; i++) a.push(...k.pos.slice(i * 3, i * 3 + 3), ...k.nor.slice(i * 3, i * 3 + 3), ...k.col.slice(i * 3, i * 3 + 3), ...k.mat.slice(i * 4, i * 4 + 4)); save(`${fleet}-${key}.f32`, a); console.log(one, a.length / 39, 'triangles'); }
} else {
  const H = await import(GAME + 'human-act.js'); await H.ready(); const F = Object.assign({}, ...(await Promise.all([1, 2, 3].map((n) => import(`${GAME}human-body-${n}.js`)))).map((m) => m.default));
  for (const [k, one] of list.entries()) {
    const [name, clip, at, ...rest] = one.split(':'), o = rest.length ? JSON.parse(rest.join(':')) : {}, r = F[name], d = new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(r.bin), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), [nv, nt] = r.lv[0], p = new Uint32Array(d.slice(0, nv * 16).buffer), I = new Uint16Array(d.slice(nv * 16, nv * 16 + nt * 6).buffer); let off = 0; for (const [a, t] of r.lv) off += a * 16 + t * 6;
    const rig = new H.Rig(new Float32Array(d.slice(off, off + H.NB * 12).buffer)); let a = H.sample(clip, +at); if (o.flex) a = H.flex(a, o.flex); const B = rig.solve(a, o, new Float32Array(H.NB * 12)) || rig.out, M = globalThis.OUT || B, a2 = []; const q = M.length ? M : B;
    const vert = (j) => { const x = [0, 1, 2, 3].map((c) => p[c * nv + j]), P = [(x[0] & 65535) / 65535 * 2.4 - 1.2, (x[0] >>> 16) / 65535 * 2.4 - .2, (x[1] & 65535) / 65535 * 2.4 - 1.2], w = [(x[3] >>> 24) / 255, ((x[1] >>> 16) & 255) / 255]; w.push(Math.max(0, 1 - w[0] - w[1])); const b = [x[3] & 255, (x[3] >>> 8) & 255, (x[3] >>> 16) & 255], m = Array.from({ length: 12 }, (_, i) => b.reduce((s, y, z) => s + q[y * 12 + i] * w[z], 0)); a2.push(...[0, 1, 2].map((i) => m[i * 4] * P[0] + m[i * 4 + 1] * P[1] + m[i * 4 + 2] * P[2] + m[i * 4 + 3]), ...[0, 1, 2].flatMap((i) => [m[i * 4], m[i * 4 + 1], m[i * 4 + 2]]), (x[2] & 65535) / 65535, 1 - (x[2] >>> 16) / 65535, x[1] >>> 24); };
    for (const j of I) vert(j); save(`man-${k}.f32`, a2); for (const t of ['col', 'nrm', 'hair']) fs.writeFileSync(`${out}/man-${k}-${t}.webp`, Buffer.from(r[t], 'base64')); console.log(k, name, clip, nt, 'triangles', r.m?.height);
  }
}
process.exit(0);
