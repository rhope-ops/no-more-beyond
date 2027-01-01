// node --test previews/westerlund/music-catalog.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, GROUPS, MISSING_MOMENTS } from './music-catalog.js';

test('every music piece has a unique id, valid group, moment, tags, and playback description', () => {
  const ids = new Set();
  const groupIds = new Set(GROUPS.map((g) => g.id));
  for (const item of CATALOG) {
    assert.ok(item.id && !ids.has(item.id), `duplicate or empty id: ${item.id}`);
    ids.add(item.id);
    assert.ok(item.title, `${item.id} title`);
    assert.ok(groupIds.has(item.group), `${item.id} group ${item.group}`);
    assert.ok(item.moment, `${item.id} moment`);
    assert.ok(Array.isArray(item.tags) && item.tags.length > 0, `${item.id} tags`);
    assert.ok(item.when && item.when.length > 8, `${item.id} when`);
  }
});

test('all Job 14 required pieces, 9 audit recordings, and missing-moment pieces are cataloged', () => {
  const ids = new Set(CATALOG.map((x) => x.id));
  const required = [
    'theme-spacers-recorded', 'theme-corporation-recorded', 'theme-reach-recorded',
    'black-doors-recorded', 'scene-hiding-seen-recorded', 'knife-range-recorded',
    'their-side-of-the-line', 'someone-kept-the-lights-on', 'residual-recorded',
    'the-weight-comes-down-recorded', 'nothing-between-us-recorded',
    'sample-size-recorded', 'recalculating-recorded', 'victory-neutral',
    'victory-nmb', 'victory-spacers',
  ];
  for (const id of required) assert.ok(ids.has(id), `missing Job 14 piece: ${id}`);

  const audit9 = CATALOG.filter((x) => x.audit9);
  assert.equal(audit9.length, 9, 'expected all 9 newly recorded pieces in audit9');
  assert.ok(MISSING_MOMENTS.length >= 7, 'expected at least 7 newly scored missing moments');
});
