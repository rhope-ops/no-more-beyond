// Tests for solid.mjs: checks solid hull interior raycasting and reactor/folder depth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const three = process.env.THREE_DIR;
let THREE, solid, buried;
if (three) {
  registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(three, 'build/three.module.js')).href : s, c) });
  THREE = await import('three');
  ({ solid, buried } = await import('./solid.mjs'));
}

test('solid() classifies interior vs exterior points accurately', { skip: !three && 'THREE_DIR is not set' }, () => {
  const hull = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 20), new THREE.MeshBasicMaterial());
  const holds = solid(hull, 4);
  assert.equal(holds([0, 0, 0]), true);
  assert.equal(holds([15, 5, 5]), true);
  assert.equal(holds([25, 0, 0]), false);
  assert.equal(holds([0, 12, 0]), false);
  assert.equal(holds([0, 0, -14]), false);
});

test('buried() counts center and 6 axis offsets inside solid armor', { skip: !three && 'THREE_DIR is not set' }, () => {
  const hull = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 20), new THREE.MeshBasicMaterial());
  const holds = solid(hull, 4);
  assert.equal(buried(holds, [0, 0, 0], 5), 7);
  assert.equal(buried(holds, [18, 0, 0], 5), 6); // +x pokes outside
  assert.equal(buried(holds, [30, 0, 0], 5), 0);
});
