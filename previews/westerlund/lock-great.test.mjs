// The railgun leaves along the bow. Set THREE_DIR to the folder of three.js. No THREE_DIR: the test is skipped, not passed
//   THREE_DIR=…/node_modules/three node --test lock-great.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url';
const DIR = process.env.THREE_DIR;
if (!DIR) test('the great gun and its line', { skip: 'THREE_DIR is not set' }, () => {});
else {
  registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
  const THREE = await import('three'), { Great } = await import('./lock-great.js'), V = (...a) => new THREE.Vector3(...a);
  // a ship at the middle, a target that lies off its bow, and a gun whose barrel already points at the target, as a gun on a mount does
  test('a gun on a mount points at the target by itself, and still the bow comes round until the shot leaves along it', () => { for (const [yaw, pitch] of [[17, 0], [-12, 6], [3, -15], [0, 0]]) { const own = new THREE.Group(), foe = new THREE.Group(); foe.position.set(4000, 0, 0).applyAxisAngle(V(0, 1, 0), yaw * Math.PI / 180).applyAxisAngle(V(0, 0, 1), pitch * Math.PI / 180); foe.updateMatrixWorld(true); const node = {}, stage = { run1: { spot: { p: V(0, 0, 0) } }, reel: { ships: [{ g: own, len: 600 }, { g: foe, len: 600 }] }, mouth() { own.updateMatrixWorld(true); const muzzle = V(200, 20, 0).applyMatrix4(own.matrixWorld); return { muzzle, dir: foe.position.clone().sub(muzzle).normalize(), d: null, pick: { g: { node } } }; } }, G = new Great(stage); G.k = 1; const l = G.line(stage.reel.ships[0]); assert.ok(l); own.quaternion.premultiply(G.dq); const { muzzle, dir } = stage.mouth(), bow = V(1, 0, 0).applyQuaternion(own.quaternion); void muzzle; assert.ok(bow.angleTo(dir) * 180 / Math.PI < .3, `${(bow.angleTo(dir) * 180 / Math.PI).toFixed(2)} degrees at ${yaw}, ${pitch}`); } });
}
