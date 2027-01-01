// node --test previews/westerlund/victory-stats.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEIGHTS, GRADE_CUTS, GRADES, FACTION_CALL, VICTORY_TIMING,
  callKeyOf, computeEfficiency, gradeOf, victoryCue, victoryLines, scheduleVictoryLines,
} from './victory-stats.js';

test('weights sum to 100% and default grade cutoffs stand at 60 and 85', () => {
  assert.ok(Math.abs(WEIGHTS.hull + WEIGHTS.hits + WEIGHTS.dodges - 1) < 1e-9);
  assert.equal(WEIGHTS.hull, 0.40);
  assert.equal(WEIGHTS.hits, 0.30);
  assert.equal(WEIGHTS.dodges, 0.30);
  assert.equal(GRADE_CUTS.good, 60);
  assert.equal(GRADE_CUTS.excellent, 85);
  assert.equal(GRADES.length, 3);
});

test('Combat Efficiency computes 40% hull + 30% perfect hits + 30% perfect dodges and clamps cleanly', () => {
  const perfect = computeEfficiency({ hullRatio: 1, perfectHits: 5, totalHits: 5, perfectDodges: 4, totalDodges: 4 });
  assert.equal(perfect.efficiency, 100);
  assert.equal(perfect.grade.key, 'excellent');

  const mid = computeEfficiency({ hull: 50, hullMax: 100, perfectHits: 2, totalHits: 4, perfectDodges: 3, totalDodges: 4 });
  // 0.4*50 + 0.3*50 + 0.3*75 = 20 + 15 + 22.5 = 57.5 -> 58
  assert.equal(mid.efficiency, 58);
  assert.equal(mid.grade.key, 'low');

  const good = computeEfficiency({ hullRatio: 0.75, perfectHits: 3, totalHits: 5, perfectDodges: 2, totalDodges: 5 });
  // 30 + 18 + 12 = 60
  assert.equal(good.efficiency, 60);
  assert.equal(good.grade.key, 'good');

  const edge84 = gradeOf(84);
  const edge85 = gradeOf(85);
  const edge59 = gradeOf(59);
  const edge60 = gradeOf(60);
  assert.equal(edge59.key, 'low');
  assert.equal(edge60.key, 'good');
  assert.equal(edge84.key, 'good');
  assert.equal(edge85.key, 'excellent');

  // Unscathed (0 enemy defense windows faced) gives 100% dodge ratio
  const unscathed = computeEfficiency({ hullRatio: 1, perfectHits: 1, totalHits: 1, perfectDodges: 0, totalDodges: 0 });
  assert.equal(unscathed.efficiency, 100);
  assert.equal(unscathed.dodgePct, 100);
});

test('faction mapping resolves 3-letter codes and falls back to neutral', () => {
  for (const [code, key] of Object.entries(FACTION_CALL)) {
    assert.equal(callKeyOf(code), key);
    assert.ok(VICTORY_TIMING[key], key);
  }
  assert.equal(callKeyOf('cng'), 'neutral');
  assert.equal(callKeyOf('gfd'), 'neutral');
  assert.equal(callKeyOf(null), 'neutral');
});

test('each victory cue produces 5 readout lines aligned to the 5 strictly increasing notes of the call', () => {
  for (const who of Object.keys(VICTORY_TIMING)) {
    const cue = victoryCue(who, 90);
    assert.equal(cue.notes.length, 5, who);
    assert.equal(cue.file, `victory-${who}-3-excellent`);
    for (let i = 1; i < 5; i++) {
      assert.ok(cue.notes[i] > cue.notes[i - 1], `${who} note ${i} > note ${i - 1}`);
    }
    const lines = victoryLines({ hullRatio: 0.9, perfectHits: 4, totalHits: 4, perfectDodges: 3, totalDodges: 4 }, who);
    assert.equal(lines.length, 5);
    assert.deepEqual(lines.map((l) => l.key), ['hull', 'hits', 'dodges', 'efficiency', 'grade']);
    assert.deepEqual(lines.map((l) => l.at), cue.notes);
  }
  const ratioLines = victoryLines({ hullRatio: 0.85, hitRatio: 0.8, dodgeRatio: 0.9 }, 'neutral');
  assert.equal(ratioLines[2].value, '90%');
  assert.equal(ratioLines[3].value, '85%');
  const unscathedLines = victoryLines({ hullRatio: 1, hitRatio: 1, dodgeRatio: 1 }, 'neutral');
  assert.equal(unscathedLines[2].value, 'Unscathed (100%)');
});

test('scheduleVictoryLines fires each line at its note delay and supports immediate & cancel', () => {
  const lines = victoryLines({ hullRatio: 0.8, perfectHits: 3, totalHits: 4, perfectDodges: 2, totalDodges: 3 }, 'exu');
  const imm = [];
  scheduleVictoryLines(lines, (l) => imm.push(l.key), { immediate: true });
  assert.deepEqual(imm, ['hull', 'hits', 'dodges', 'efficiency', 'grade']);

  const timers = [];
  const cleared = [];
  const cancel = scheduleVictoryLines(lines, (l) => timers.push(l.key), {
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: (id) => cleared.push(id),
  });
  assert.equal(timers.length, 5);
  assert.deepEqual(timers.map((t) => t.ms), lines.map((l) => Math.round(l.at * 1000)));
  cancel();
  assert.equal(cleared.length, 5);
});
