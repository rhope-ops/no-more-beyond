// Victory sound timing and Combat Efficiency stats for Westerlund fights.
// Combat Efficiency = hull left 40% + perfect hits 30% + perfect dodges 30%.
// Grades (default thresholds until the owner changes them): < 60 Low (Grade I), 60-84 Good (Grade II), >= 85 Excellent (Grade III).
// Five readout lines are timed onto the five notes of the faction's victory call (from tools/music/westerlund_victory.py).

export const WEIGHTS = { hull: 0.40, hits: 0.30, dodges: 0.30 };
export const GRADE_CUTS = { good: 60, excellent: 85 };
export const GRADES = [
  { index: 0, key: 'low', tier: 'Grade I', label: 'Hard-Won' },
  { index: 1, key: 'good', tier: 'Grade II', label: 'Clean Victory' },
  { index: 2, key: 'excellent', tier: 'Grade III', label: 'Decisive' },
];

// Faction key mapping from 3-letter ship/faction codes to victory call keys.
export const FACTION_CALL = {
  exu: 'union',
  jsn: 'navy',
  nmb: 'nmb',
  spc: 'spacers',
  mma: 'reach',
  uic: 'uic',
};

// Note timestamps (seconds) for the 5 call moments matching tools/music/westerlund_victory.py:
// [note 1, note 2, note 3, last/resolution note, leap/cadence note].
export const VICTORY_TIMING = {
  neutral: { name: 'Any faction', notes: [0.00, 0.46, 0.70, 1.16, 1.78], seconds: [3.0, 4.2, 6.0] },
  union:   { name: 'Extrasolar Union', notes: [0.00, 0.48, 0.64, 1.12, 1.74], seconds: [3.0, 4.2, 6.0] },
  navy:    { name: 'Jovian Systems Navy', notes: [0.00, 0.48, 0.64, 1.14, 1.76], seconds: [3.0, 4.2, 6.0] },
  nmb:     { name: 'No More Beyond', notes: [0.00, 0.44, 0.72, 1.24, 1.86], seconds: [3.0, 4.2, 6.0] },
  spacers: { name: 'Spacers Guild', notes: [0.00, 0.32, 0.64, 1.24, 1.86], seconds: [3.0, 4.2, 6.0] },
  reach:   { name: "Perdition's Reach", notes: [0.00, 0.60, 1.02, 1.20, 1.82], seconds: [3.0, 4.2, 6.0] },
  uic:     { name: 'Ultramarine Interstellar Combine', notes: [0.00, 0.48, 0.64, 1.12, 1.74], seconds: [3.0, 4.2, 6.0] },
};

const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

/**
 * Resolve faction code (e.g. 'exu', 'jsn', 'nmb', 'spc', 'mma', 'uic', or already a call key)
 * to one of the supported victory call keys, defaulting to 'neutral'.
 */
export function callKeyOf(faction) {
  if (!faction) return 'neutral';
  const k = String(faction).toLowerCase().trim();
  if (VICTORY_TIMING[k]) return k;
  return FACTION_CALL[k] || 'neutral';
}

/**
 * Compute Combat Efficiency (0..100) and breakdown from fight statistics.
 * Input fields:
 *   hullRatio: remaining hull fraction in [0, 1] (or hull / hullMax)
 *   perfectHits, totalHits: counts of perfect strikes vs total strike attempts
 *   perfectDodges, totalDodges: counts of perfect dodges/blocks vs total defense windows
 * Edge cases:
 *   - 0 defense windows faced (enemy destroyed before firing) counts as 100% dodges (unscathed).
 *   - 0 strike attempts recorded counts as 0% perfect hits.
 */
export function computeEfficiency(stats = {}) {
  const hullRatio = clamp01(
    stats.hullRatio != null
      ? stats.hullRatio
      : stats.hullMax > 0
        ? (stats.hull ?? 0) / stats.hullMax
        : 0
  );
  const totalHits = Math.max(0, Math.round(stats.totalHits || 0));
  const perfectHits = Math.max(0, Math.min(totalHits, Math.round(stats.perfectHits || 0)));
  const hitRatio = stats.hitRatio != null
    ? clamp01(stats.hitRatio)
    : totalHits > 0 ? perfectHits / totalHits : 0;

  const totalDodges = Math.max(0, Math.round(stats.totalDodges || 0));
  const perfectDodges = Math.max(0, Math.min(totalDodges, Math.round(stats.perfectDodges || 0)));
  const dodgeRatio = stats.dodgeRatio != null
    ? clamp01(stats.dodgeRatio)
    : totalDodges > 0 ? perfectDodges / totalDodges : 1;

  const raw = 100 * (WEIGHTS.hull * hullRatio + WEIGHTS.hits * hitRatio + WEIGHTS.dodges * dodgeRatio);
  const efficiency = Math.max(0, Math.min(100, Math.round(raw + 1e-9)));
  const grade = gradeOf(efficiency);
  return {
    hullRatio,
    hullPct: Math.round(hullRatio * 100),
    perfectHits,
    totalHits,
    hitRatio,
    hitPct: Math.round(hitRatio * 100),
    perfectDodges,
    totalDodges,
    dodgeRatio,
    dodgePct: Math.round(dodgeRatio * 100),
    efficiency,
    grade,
  };
}

/** Return grade descriptor for a Combat Efficiency percentage (0..100). */
export function gradeOf(efficiency) {
  const e = Number.isFinite(efficiency) ? efficiency : 0;
  if (e >= GRADE_CUTS.excellent) return GRADES[2];
  if (e >= GRADE_CUTS.good) return GRADES[1];
  return GRADES[0];
}

/** Return sound file stem and timing info for a faction + Combat Efficiency result. */
export function victoryCue(faction, efficiency) {
  const who = callKeyOf(faction);
  const grade = typeof efficiency === 'object' && efficiency?.grade ? efficiency.grade : gradeOf(efficiency);
  const timing = VICTORY_TIMING[who];
  return {
    who,
    grade,
    file: `victory-${who}-${grade.index + 1}-${grade.key}`,
    fallback: `victory-neutral-${grade.index + 1}-${grade.key}`,
    notes: [...timing.notes],
    duration: timing.seconds[grade.index],
  };
}

/**
 * Build the 5 readout lines, each paired with its exact note timestamp (seconds)
 * from the faction's victory call.
 */
export function victoryLines(stats, faction = 'neutral') {
  const s = stats && typeof stats.efficiency === 'number' ? stats : computeEfficiency(stats);
  const cue = victoryCue(faction, s.efficiency);
  const hitsVal = s.totalHits > 0 ? `${s.perfectHits} / ${s.totalHits} (${s.hitPct}%)` : `${s.hitPct}%`;
  const dodgesVal = s.totalDodges > 0
    ? `${s.perfectDodges} / ${s.totalDodges} (${s.dodgePct}%)`
    : s.dodgePct === 100 ? 'Unscathed (100%)' : `${s.dodgePct}%`;
  return [
    { key: 'hull',       at: cue.notes[0], label: 'Hull intact',       value: `${s.hullPct}%`,     weight: '40%' },
    { key: 'hits',       at: cue.notes[1], label: 'Perfect hits',      value: hitsVal,             weight: '30%' },
    { key: 'dodges',     at: cue.notes[2], label: 'Perfect dodges',    value: dodgesVal,           weight: '30%' },
    { key: 'efficiency', at: cue.notes[3], label: 'Combat Efficiency', value: `${s.efficiency}%`,  emphasis: true },
    { key: 'grade',      at: cue.notes[4], label: 'Grade',             value: `${s.grade.tier} — ${s.grade.label}`, grade: s.grade.key },
  ];
}

/**
 * Schedule callbacks for each of the 5 victory lines on its note timestamp.
 * Returns a cancel function that clears all pending timers.
 * When immediate=true (e.g. prefers-reduced-motion), invokes all 5 synchronously.
 */
export function scheduleVictoryLines(lines, onShow, { immediate = false, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  if (immediate) {
    lines.forEach((line, idx) => onShow(line, idx));
    return () => {};
  }
  const ids = lines.map((line, idx) => setTimer(() => onShow(line, idx), Math.max(0, Math.round(line.at * 1000))));
  return () => ids.forEach((id) => clearTimer(id));
}
