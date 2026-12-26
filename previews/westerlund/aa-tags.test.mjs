// TEMPORARY: builds every model and compares content.js with the output of the tool. It leaves the branch in the next commit
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const three = process.env.THREE_DIR;
test('content.js is the output of tag-models.mjs, byte for byte', { skip: three ? false : 'THREE_DIR is not set' }, () => { const r = spawnSync(process.execPath, [fileURLToPath(new URL('./tag-models.mjs', import.meta.url)), three, '--check'], { encoding: 'utf8' }); console.log(`# ${r.stdout.slice(-600)} ${r.stderr.slice(-600)}`); assert.equal(r.status, 0); });
