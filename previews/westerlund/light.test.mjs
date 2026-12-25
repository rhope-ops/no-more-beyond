// The switch "Light: now / new" (stage.js, newLight): each state draws its own picture, "now" comes back exactly, and nothing is loaded twice.
//   THREE_DIR=…/node_modules/three node --test light.test.mjs      No THREE_DIR: skipped, not passed. The real page: tests/westerlund_light_visual_e2e.py
import test from 'node:test'; import assert from 'node:assert/strict';
const DIR = process.env.THREE_DIR;
if (!DIR) test('light', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { library } = await import('./plan-models.mjs'); await library(DIR);
  const THREE = await import('three'), { addLights, newLight, flat } = await import('./stage.js');
  const make = (draw = () => {}) => {
    const scene = new THREE.Scene(), l = addLights(scene, 16), read = () => [l.sun.intensity, l.sun.color.getHex(), l.fill.intensity, l.back.intensity, scene.environmentIntensity, scene.backgroundIntensity, scene.userData.dim ?? 1], seen = [];
    const R = { toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, render(...a) { seen.push(read()); draw(R, ...a); } }, bloom = { strength: .32, radius: .55, threshold: .82, enabled: true };
    return { scene, l, read, seen, R, bloom, light: newLight(R, bloom), cam: new THREE.PerspectiveCamera() };
  };
  test('new: the lamps change for the draw only, and follow what a film does with them', () => {
    const m = make(), a = m.read(); m.R.render(m.scene, m.cam); assert.deepEqual(m.seen[0], a); m.light.set(true); m.R.render(m.scene, m.cam); const n = m.seen[1];
    assert.ok(n[0] > a[0] && n[2] < a[2] * .2 && n[3] === 0 && n[4] < a[4] && n[5] < a[5] && n[6] < 1, 'one strong star, almost no other light'); assert.deepEqual(m.read(), a);
    m.l.sun.intensity = a[0] / 2; m.l.fill.intensity = 0; m.R.render(m.scene, m.cam); assert.ok(Math.abs(m.seen[2][0] - n[0] / 2) < 1e-9); assert.equal(m.seen[2][2], 0, 'a film that puts the light out stays dark');
  });
  test('now again: the lens is as it was', () => {
    const m = make(), a = [m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }]; m.light.set(false); m.light.set(true); m.light.set(true); assert.notDeepEqual([m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }], a); m.light.set(false); assert.deepEqual([m.R.toneMapping, m.R.toneMappingExposure, { ...m.bloom }], a); m.R.render(m.scene, m.cam); assert.deepEqual(m.seen[0], m.read());
  });
  test('a draw inside a draw does not count twice, and an error gives the lamps back', () => {
    let deep = 0; const m = make((R, s, c) => { if (deep++ < 1) R.render(s, c); else throw Error('stop'); }), a = m.read(); m.light.set(true); assert.throws(() => m.R.render(m.scene, m.cam), /stop/); assert.deepEqual(m.seen[0], m.seen[1]); assert.deepEqual(m.read(), a);
  });
  test('a flat instrument picture is flat, a glass pane is not', () => { assert.ok(flat(new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000))); assert.ok(!flat(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))); assert.ok(!flat(new THREE.PerspectiveCamera())); });
}
