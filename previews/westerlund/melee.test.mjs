// A battle of several ships, each on its own. Plan: docs/tasks/westerlund-group.md. No picture: node --test melee.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { fights, file } from './melee-old.mjs';
test('one ship against one is as it was: the log, the frames and the end of each stored fight', () => { const was = JSON.parse(readFileSync(file, 'utf8')), bad = []; let n = 0; for (const [name, f] of fights()) { n++; const now = f(); if (now !== was[name]) bad.push(`${name}: ${was[name]} -> ${now}`); } assert.equal(n, Object.keys(was).length); assert.deepEqual(bad, []); });
