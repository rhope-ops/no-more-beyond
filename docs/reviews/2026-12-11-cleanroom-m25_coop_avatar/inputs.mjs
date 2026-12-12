/**
 * Deterministic cleanroom test input generator for `m25_coop_avatar.js`.
 *
 * Inputs ONLY — no expected outputs.
 *
 * Each returned item has the shape:
 *   { id: string, fn: string, args: Array, setup: object | null }
 *
 * Sentinel placeholders in `args`:
 *   - '__COOP__':   hydrated via `initM25CoopState(setup.maxFactions ?? 16)`,
 *                   then patched with `setup.scalars` and `setup.arrays` (`{ field: [[idx, val], ...] }`).
 *   - '__ENGINE__': hydrated as `{ m25, bivouacs, _geoGrid }` from `setup`:
 *                   - `setup.m25`: `null` or `{ rockMassMu, thermalMu, coop }` where `coop` is `null` or a coop-setup object.
 *                   - `setup.bivouacs`: `null` or `Array<{ x, y }>`.
 *                   - `setup.geoGrid`: `null` or `{ fill: number, patches?: Array<[idx, val]> }` (length `192 * 256 = 49152`).
 */

function createRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function randFloat(rng, min, max) {
  return min + rng() * (max - min);
}

function coopSetup(overrides = {}) {
  return {
    kind: 'coop',
    maxFactions: overrides.maxFactions ?? 16,
    scalars: overrides.scalars ?? {},
    arrays: overrides.arrays ?? {},
  };
}

function engineSetup({ m25 = null, bivouacs = null, geoGrid = null } = {}) {
  return {
    kind: 'engine',
    m25,
    bivouacs,
    geoGrid,
  };
}

function makeRockMass(overrides = {}) {
  const arr = new Array(24).fill(0);
  for (const [k, v] of Object.entries(overrides)) {
    arr[Number(k)] = v;
  }
  return arr;
}

function makeThermal(overrides = {}) {
  const arr = new Array(64).fill(0);
  for (const [k, v] of Object.entries(overrides)) {
    arr[Number(k)] = v;
  }
  return arr;
}

export function generateInputs() {
  const cases = [];
  const add = (id, fn, args, setup = null) => {
    cases.push({ id, fn, args, setup });
  };

  // =========================================================================
  // 1. getHelpersNeeded(tier, isDirector = false, isAvatar = false)
  // =========================================================================
  add('ghn_default_empty', 'getHelpersNeeded', []);
  add('ghn_tier_1_default', 'getHelpersNeeded', [1]);
  add('ghn_tier_2', 'getHelpersNeeded', [2, false, false]);
  add('ghn_tier_3', 'getHelpersNeeded', [3, false, false]);
  add('ghn_tier_4', 'getHelpersNeeded', [4, false, false]);
  add('ghn_tier_5_cap', 'getHelpersNeeded', [5, false, false]);
  add('ghn_tier_99_cap', 'getHelpersNeeded', [99, false, false]);
  add('ghn_tier_0_clamp', 'getHelpersNeeded', [0, false, false]);
  add('ghn_tier_neg1', 'getHelpersNeeded', [-1, false, false]);
  add('ghn_tier_neg100', 'getHelpersNeeded', [-100, false, false]);
  add('ghn_tier_float_trunc', 'getHelpersNeeded', [3.95, false, false]);
  add('ghn_tier_neg_float', 'getHelpersNeeded', [-0.9, false, false]);
  add('ghn_tier_nan', 'getHelpersNeeded', [NaN, false, false]);
  add('ghn_tier_inf', 'getHelpersNeeded', [Infinity, false, false]);
  add('ghn_tier_neginf', 'getHelpersNeeded', [-Infinity, false, false]);
  add('ghn_tier_null', 'getHelpersNeeded', [null, false, false]);
  add('ghn_tier_int32_max', 'getHelpersNeeded', [2147483647, false, false]);
  add('ghn_tier_int32_overflow', 'getHelpersNeeded', [2147483648, false, false]);
  add('ghn_tier_uint32_wrap', 'getHelpersNeeded', [4294967299, false, false]);
  add('ghn_director_only', 'getHelpersNeeded', [1, true, false]);
  add('ghn_avatar_only', 'getHelpersNeeded', [1, false, true]);
  add('ghn_avatar_beats_director', 'getHelpersNeeded', [5, true, true]);
  add('ghn_truthy_flags', 'getHelpersNeeded', [2, 1, 'yes']);

  // =========================================================================
  // 2. initM25CoopState(maxFactions = 16)
  // =========================================================================
  add('init_default', 'initM25CoopState', []);
  add('init_undef', 'initM25CoopState', [undefined]);
  add('init_0', 'initM25CoopState', [0]);
  add('init_1', 'initM25CoopState', [1]);
  add('init_4', 'initM25CoopState', [4]);
  add('init_16', 'initM25CoopState', [16]);
  add('init_32', 'initM25CoopState', [32]);

  // =========================================================================
  // 3. openCooperativeAssembly(...)
  // =========================================================================
  add('open_tier1_defaults', 'openCooperativeAssembly', ['__COOP__', 0, 42, 1, 0, 500], coopSetup());
  add('open_tier3_gather', 'openCooperativeAssembly', ['__COOP__', 1, 500, 3, 1, 1000, 2500, 120, false, false], coopSetup());
  add('open_director', 'openCooperativeAssembly', ['__COOP__', 2, 777, 1, 2, 200, 1500, 300, true, false], coopSetup());
  add('open_avatar', 'openCooperativeAssembly', ['__COOP__', 3, 888, 1, 0, 300, 9000, 65535, true, true], coopSetup());
  add('open_fac_wrap_16', 'openCooperativeAssembly', ['__COOP__', 16, 10, 2, 1, 100], coopSetup());
  add('open_fac_neg1', 'openCooperativeAssembly', ['__COOP__', -1, 10, 2, 1, 100], coopSetup());
  add('open_dup_slot0', 'openCooperativeAssembly', ['__COOP__', 1, 500, 2, 0, 1000], coopSetup({
    arrays: { asmState: [[16, 1]], asmCell: [[16, 500]] },
  }));
  add('open_dup_slot15_after_free0', 'openCooperativeAssembly', ['__COOP__', 1, 500, 2, 0, 1000], coopSetup({
    arrays: { asmState: [[31, 3]], asmCell: [[31, 500]] },
  }));
  add('open_same_cell_free_allowed', 'openCooperativeAssembly', ['__COOP__', 1, 500, 2, 0, 1000], coopSetup({
    arrays: { asmState: [[16, 0]], asmCell: [[16, 500]] },
  }));
  add('open_same_cell_other_fac', 'openCooperativeAssembly', ['__COOP__', 2, 500, 2, 0, 1000], coopSetup({
    arrays: { asmState: [[16, 1]], asmCell: [[16, 500]] },
  }));
  add('open_pool_full', 'openCooperativeAssembly', ['__COOP__', 0, 999, 2, 0, 1000], coopSetup({
    arrays: {
      asmState: Array.from({ length: 16 }, (_, i) => [i, 1]),
      asmCell: Array.from({ length: 16 }, (_, i) => [i, i + 1]),
    },
  }));
  add('open_first_free_middle', 'openCooperativeAssembly', ['__COOP__', 0, 250, 4, 2, 50], coopSetup({
    arrays: {
      asmState: [[0, 1], [1, 2], [2, 3], [4, 1]],
      asmCell: [[0, 1], [1, 2], [2, 3], [4, 5]],
    },
  }));
  add('open_tier_mask_and_zero', 'openCooperativeAssembly', ['__COOP__', 0, 12, 0, 7, 0, -1, 70000, false, false], coopSetup());
  add('open_tier_8_wrap', 'openCooperativeAssembly', ['__COOP__', 0, 13, 8, -1, 10, 4294967296, -1, false, false], coopSetup());
  add('open_escrow_stride_preserve', 'openCooperativeAssembly', ['__COOP__', 0, 14, 2, 1, 100, 777, 5], coopSetup({
    arrays: { asmEscrow: [[0, 99], [1, 111], [2, 222], [3, 333]] },
  }));

  // =========================================================================
  // 4. contributeAssemblyHelper(coop, slotIdx, logicalMult = 1, isArchitect = false)
  // =========================================================================
  add('contrib_neg_slot', 'contributeAssemblyHelper', ['__COOP__', -1, 1, false], coopSetup());
  add('contrib_state_free', 'contributeAssemblyHelper', ['__COOP__', 0, 1, false], coopSetup({
    arrays: { asmState: [[0, 0]], asmNeed: [[0, 3]] },
  }));
  add('contrib_state_assemble', 'contributeAssemblyHelper', ['__COOP__', 0, 1, false], coopSetup({
    arrays: { asmState: [[0, 2]], asmNeed: [[0, 3]], asmHave: [[0, 1]] },
  }));
  add('contrib_state_seed', 'contributeAssemblyHelper', ['__COOP__', 0, 1, false], coopSetup({
    arrays: { asmState: [[0, 3]], asmNeed: [[0, 3]], asmHave: [[0, 1]] },
  }));
  add('contrib_already_full', 'contributeAssemblyHelper', ['__COOP__', 0, 1, false], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 3]] },
  }));
  add('contrib_defaults', 'contributeAssemblyHelper', ['__COOP__', 0], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 0]] },
  }));
  add('contrib_mult_zero', 'contributeAssemblyHelper', ['__COOP__', 0, 0, false], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 0]] },
  }));
  add('contrib_mult_neg', 'contributeAssemblyHelper', ['__COOP__', 0, -5, false], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 0]] },
  }));
  add('contrib_mult_frac', 'contributeAssemblyHelper', ['__COOP__', 0, 0.9, false], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 0]] },
  }));
  add('contrib_first_architect', 'contributeAssemblyHelper', ['__COOP__', 0, 1, true], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 0]], asmHasArchitect: [[0, 0]] },
  }));
  add('contrib_second_architect', 'contributeAssemblyHelper', ['__COOP__', 0, 1, true], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 4]], asmHave: [[0, 2]], asmHasArchitect: [[0, 1]] },
  }));
  add('contrib_architect_high_mult', 'contributeAssemblyHelper', ['__COOP__', 0, 4.7, true], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 10]], asmHave: [[0, 0]], asmHasArchitect: [[0, 0]] },
  }));
  add('contrib_clamp_transition', 'contributeAssemblyHelper', ['__COOP__', 0, 10, true], coopSetup({
    arrays: { asmState: [[0, 1]], asmNeed: [[0, 3]], asmHave: [[0, 2]], asmHasArchitect: [[0, 0]] },
  }));

  // =========================================================================
  // 5. resolveAssemblyTimeout(coop, slotIdx, curTick)
  // =========================================================================
  add('timeout_not_gather', 'resolveAssemblyTimeout', ['__COOP__', 0, 9999], coopSetup({
    arrays: { asmState: [[0, 2]], asmDeadline: [[0, 100]] },
  }));
  add('timeout_before_deadline', 'resolveAssemblyTimeout', ['__COOP__', 0, 499], coopSetup({
    arrays: { asmState: [[0, 1]], asmDeadline: [[0, 500]], asmPosture: [[0, 0]] },
  }));
  add('timeout_cons_seed_0', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: { asmState: [[0, 1]], asmDeadline: [[0, 500]], asmPosture: [[0, 0]], facSeedCount: [[0, 0]] },
  }));
  add('timeout_cons_seed_1', 'resolveAssemblyTimeout', ['__COOP__', 17, 500], coopSetup({
    arrays: { asmState: [[17, 1]], asmDeadline: [[17, 500]], asmPosture: [[17, 0]], facSeedCount: [[1, 1]] },
  }));
  add('timeout_cons_refund_cap', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 0]],
      facSeedCount: [[0, 2]],
      asmEscrow: [[0, 1005]],
    },
  }));
  add('timeout_meas_under_half_seed', 'resolveAssemblyTimeout', ['__COOP__', 0, 600], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 1]],
      asmNeed: [[0, 3]],
      asmHave: [[0, 1]],
      facSeedCount: [[0, 0]],
    },
  }));
  add('timeout_meas_under_half_refund', 'resolveAssemblyTimeout', ['__COOP__', 0, 600], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 1]],
      asmNeed: [[0, 5]],
      asmHave: [[0, 2]],
      facSeedCount: [[0, 2]],
      asmEscrow: [[0, 999]],
    },
  }));
  add('timeout_meas_exact_half_odd', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 1]],
      asmNeed: [[0, 3]],
      asmHave: [[0, 2]],
    },
  }));
  add('timeout_meas_exact_half_even', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 1]],
      asmNeed: [[0, 4]],
      asmHave: [[0, 2]],
    },
  }));
  add('timeout_bold_zero_have', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 2]],
      asmNeed: [[0, 4]],
      asmHave: [[0, 0]],
    },
  }));
  add('timeout_bold_partial_have', 'resolveAssemblyTimeout', ['__COOP__', 0, 500], coopSetup({
    arrays: {
      asmState: [[0, 1]],
      asmDeadline: [[0, 500]],
      asmPosture: [[0, 2]],
      asmNeed: [[0, 5]],
      asmHave: [[0, 2]],
    },
  }));
  add('timeout_posture_3_bold', 'resolveAssemblyTimeout', ['__COOP__', 32, 500], coopSetup({
    arrays: {
      asmState: [[32, 1]],
      asmDeadline: [[32, 500]],
      asmPosture: [[32, 3]],
      asmNeed: [[32, 10]],
      asmHave: [[32, 0]],
    },
  }));

  // =========================================================================
  // 6. scoreAvatarImprint(roleCounts6, subFracs5)
  // =========================================================================
  add('imprint_all_zero', 'scoreAvatarImprint', [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
  add('imprint_empty_arrays', 'scoreAvatarImprint', [[], []]);
  add('imprint_null_undef_nan', 'scoreAvatarImprint', [[null, undefined, NaN, 0, 0, 0], [null, undefined, NaN, 0, 0]]);
  add('imprint_pure_collector', 'scoreAvatarImprint', [[10, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0]]);
  add('imprint_pure_soldier', 'scoreAvatarImprint', [[0, 0, 0, 10, 0, 0], [0, 1, 0, 0, 0]]);
  add('imprint_pure_explorer', 'scoreAvatarImprint', [[0, 10, 0, 0, 0, 0], [0, 0, 1, 0, 0]]);
  add('imprint_pure_logistics', 'scoreAvatarImprint', [[0, 0, 10, 0, 0, 0], [0, 0, 0, 1, 0]]);
  add('imprint_pure_director', 'scoreAvatarImprint', [[0, 0, 0, 0, 0, 4], [0, 0, 0, 0, 1]]);
  add('imprint_damp_1', 'scoreAvatarImprint', [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 0]]);
  add('imprint_damp_7', 'scoreAvatarImprint', [[0, 0, 0, 0, 7, 0], [0, 0, 0, 0.5, 0.5]]);
  add('imprint_damp_8_exact', 'scoreAvatarImprint', [[0, 8, 0, 0, 0, 0], [0.2, 0.2, 0.2, 0.2, 0.2]]);
  add('imprint_equal_subs_tie', 'scoreAvatarImprint', [[0, 0, 0, 0, 0, 0], [0.2, 0.2, 0.2, 0.2, 0.2]]);
  add('imprint_neg_roles', 'scoreAvatarImprint', [[-5, 0, 0, 10, 0, 0], [0, 0.5, 0, 0, 0]]);
  add('imprint_large_counts', 'scoreAvatarImprint', [[1e6, 2e6, 3e6, 4e6, 5e6, 6e6], [0.1, 0.2, 0.3, 0.2, 0.2]]);

  // =========================================================================
  // 7. getAvatarMemoryLock(tier)
  // =========================================================================
  add('memlock_undef', 'getAvatarMemoryLock', [undefined]);
  add('memlock_null', 'getAvatarMemoryLock', [null]);
  add('memlock_nan', 'getAvatarMemoryLock', [NaN]);
  add('memlock_inf', 'getAvatarMemoryLock', [Infinity]);
  add('memlock_neginf', 'getAvatarMemoryLock', [-Infinity]);
  add('memlock_neg5', 'getAvatarMemoryLock', [-5]);
  add('memlock_0', 'getAvatarMemoryLock', [0]);
  add('memlock_1', 'getAvatarMemoryLock', [1]);
  add('memlock_2', 'getAvatarMemoryLock', [2]);
  add('memlock_3', 'getAvatarMemoryLock', [3]);
  add('memlock_4', 'getAvatarMemoryLock', [4]);
  add('memlock_5', 'getAvatarMemoryLock', [5]);
  add('memlock_10', 'getAvatarMemoryLock', [10]);
  add('memlock_float_2_9', 'getAvatarMemoryLock', [2.9]);
  add('memlock_int32_overflow', 'getAvatarMemoryLock', [2147483648]);
  add('memlock_uint32_wrap', 'getAvatarMemoryLock', [4294967299]);

  // =========================================================================
  // 8. reabsorbAvatar(coop, faction, curTick, forcedByGambleLoss = false)
  // =========================================================================
  add('reabsorb_not_alive', 'reabsorbAvatar', ['__COOP__', 2, 5000], coopSetup());
  add('reabsorb_before_born', 'reabsorbAvatar', ['__COOP__', 2, 500, false], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 1]], avBornTick: [[2, 1000]], avMemLock: [[2, 40]] },
  }));
  add('reabsorb_59_9s', 'reabsorbAvatar', ['__COOP__', 2, 1599, false], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 1]], avBornTick: [[2, 1000]], avMemLock: [[2, 40]] },
  }));
  add('reabsorb_60_0s', 'reabsorbAvatar', ['__COOP__', 2, 1600, false], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 1]], avBornTick: [[2, 1000]], avMemLock: [[2, 40]] },
  }));
  add('reabsorb_300s_cap', 'reabsorbAvatar', ['__COOP__', 2, 4000, false], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 4]], avBornTick: [[2, 1000]], avMemLock: [[2, 50]] },
  }));
  add('reabsorb_900s_clamped', 'reabsorbAvatar', ['__COOP__', 2, 10000], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 0]], avBornTick: [[2, 1000]] },
  }));
  add('reabsorb_gamble_loss', 'reabsorbAvatar', ['__COOP__', 2, 4600, true], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 1]], avBornTick: [[2, 1000]], avMemLock: [[2, 45]] },
  }));
  add('reabsorb_imprint_cap_040', 'reabsorbAvatar', ['__COOP__', 2, 4600, false], coopSetup({
    arrays: {
      avAlive: [[2, 1]],
      avAspect: [[2, 3]],
      avBornTick: [[2, 1000]],
      avImprintRaw: [[2 * 5 + 3, 0.35]],
    },
  }));
  add('reabsorb_imprint_already_040', 'reabsorbAvatar', ['__COOP__', 2, 4600, false], coopSetup({
    arrays: {
      avAlive: [[2, 1]],
      avAspect: [[2, 3]],
      avBornTick: [[2, 1000]],
      avImprintRaw: [[2 * 5 + 3, 0.40]],
    },
  }));
  add('reabsorb_fac_wrap_18', 'reabsorbAvatar', ['__COOP__', 18, 2200, false], coopSetup({
    arrays: { avAlive: [[2, 1]], avAspect: [[2, 2]], avBornTick: [[2, 1000]] },
  }));

  // =========================================================================
  // 9. attemptPhageInjection(...)
  // =========================================================================
  add('phage_prec_dehydrated_all', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, 10, true, true], coopSetup({
    arrays: { phageCdUntil: [[0, 2000]], crisprUntil: [[1, 3000]] },
  }));
  add('phage_prec_recession', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, 10, true, false], coopSetup({
    arrays: { phageCdUntil: [[0, 2000]], crisprUntil: [[1, 3000]] },
  }));
  add('phage_prec_victim_small', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, 39, false, false], coopSetup({
    arrays: { phageCdUntil: [[0, 2000]], crisprUntil: [[1, 3000]] },
  }));
  add('phage_prec_att_cd', 'attemptPhageInjection', ['__COOP__', 0, 1, 1999, 100, false, false], coopSetup({
    arrays: { phageCdUntil: [[0, 2000]], crisprUntil: [[1, 3000]] },
  }));
  add('phage_prec_att_win_cap', 'attemptPhageInjection', ['__COOP__', 0, 1, 2000, 100, false, false], coopSetup({
    arrays: { phageWindowCount: [[0, 2]], crisprUntil: [[1, 3000]] },
  }));
  add('phage_crispr_immune', 'attemptPhageInjection', ['__COOP__', 0, 1, 2999, 100, false, false], coopSetup({
    arrays: { crisprUntil: [[1, 3000]] },
  }));
  add('phage_exact_boundaries_ok', 'attemptPhageInjection', ['__COOP__', 0, 1, 2000, 40, false, false], coopSetup({
    arrays: { phageCdUntil: [[0, 2000]], phageWindowCount: [[0, 1]], crisprUntil: [[1, 2000]] },
  }));
  add('phage_cap_78', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, 1000, false, false], coopSetup());
  add('phage_779_probes', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, 779, false, false], coopSetup());
  add('phage_neg_probes', 'attemptPhageInjection', ['__COOP__', 0, 1, 1000, -50, false, false], coopSetup());
  add('phage_self_fac_wrap', 'attemptPhageInjection', ['__COOP__', 16, 32, 500, 200, false, false], coopSetup());

  // =========================================================================
  // 10. resolveBolideImpact(engine, wx, wy, rockIdx, depositMu)
  // =========================================================================
  add('bolide_no_m25', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({ m25: null }));
  add('bolide_no_rock_arr', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({
    m25: { rockMassMu: null, coop: coopSetup() },
  }));
  add('bolide_core_excl_inside', 'resolveBolideImpact', ['__ENGINE__', 0.25, 0.1, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 500, 2: 500 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [{ x: 0.2, y: 0.1 }],
    geoGrid: { fill: 0.2 },
  }));
  add('bolide_core_excl_boundary_014', 'resolveBolideImpact', ['__ENGINE__', 0.34, 0.1, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 500, 2: 500 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [{ x: 0.2, y: 0.1 }],
    geoGrid: { fill: 0.2 },
  }));
  add('bolide_spire_excl', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 500, 2: 500 }), coop: coopSetup({ scalars: { spireCell: 24 * 64 + 32 } }) },
    bivouacs: [],
    geoGrid: { fill: 0.2 },
  }));
  add('bolide_ocean_excl', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 500, 2: 500 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: -0.021 },
  }));
  add('bolide_sea_level_exact_allowed', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 500, 2: 500 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: -0.02 },
  }));
  add('bolide_empty_rock_rare_only', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 100], engineSetup({
    m25: { rockMassMu: makeRockMass({ 0: 9999, 1: 0, 2: 0 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: 0.2 },
  }));
  add('bolide_debit_nvn_then_exo', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 0, 350], engineSetup({
    m25: { rockMassMu: makeRockMass({ 0: 500, 1: 300, 2: 200 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: 0.05 },
  }));
  add('bolide_debit_clamped_avail', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 7, 9999], engineSetup({
    m25: { rockMassMu: makeRockMass({ 21: 100, 22: 80, 23: 50 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: 0.4 },
  }));
  add('bolide_neg_deposit', 'resolveBolideImpact', ['__ENGINE__', 0.0, 0.0, 8, -250], engineSetup({
    m25: { rockMassMu: makeRockMass({ 1: 300, 2: 200 }), coop: coopSetup({ scalars: { spireCell: 0 } }) },
    bivouacs: [],
    geoGrid: { fill: 0.3 },
  }));
  add('bolide_no_geogrid_no_coop', 'resolveBolideImpact', ['__ENGINE__', -2.5, 2.5, -1, 150], engineSetup({
    m25: { rockMassMu: makeRockMass({ 22: 100, 23: 100 }), coop: null },
    bivouacs: null,
    geoGrid: null,
  }));

  // =========================================================================
  // 11. advancePrecursorSpireDecode(coop, faction, deltaProgress)
  // =========================================================================
  add('spire_null_coop', 'advancePrecursorSpireDecode', [null, 0, 100]);
  add('spire_undef_coop', 'advancePrecursorSpireDecode', [undefined, 0, 100]);
  add('spire_partial', 'advancePrecursorSpireDecode', ['__COOP__', 3, 400], coopSetup());
  add('spire_exact_999', 'advancePrecursorSpireDecode', ['__COOP__', 3, 999], coopSetup());
  add('spire_exact_1000', 'advancePrecursorSpireDecode', ['__COOP__', 19, 1], coopSetup({
    scalars: { spireProgress: 999 },
  }));
  add('spire_overshoot_1000', 'advancePrecursorSpireDecode', ['__COOP__', -1, 5000], coopSetup({
    scalars: { spireProgress: 600 },
  }));
  add('spire_already_granted', 'advancePrecursorSpireDecode', ['__COOP__', 5, 100], coopSetup({
    scalars: { spireProgress: 1000, spireDecodedBy: 3, spireRelicGranted: true },
  }));
  add('spire_neg_delta', 'advancePrecursorSpireDecode', ['__COOP__', 2, -200], coopSetup({
    scalars: { spireProgress: 250 },
  }));
  add('spire_nan_delta', 'advancePrecursorSpireDecode', ['__COOP__', 2, NaN], coopSetup({
    scalars: { spireProgress: 250 },
  }));

  // =========================================================================
  // 12. updateTruceFrontier(coop, rivalFac, hostileAct, peacefulWindows)
  // =========================================================================
  add('truce_peaceful_1', 'updateTruceFrontier', ['__COOP__', 2, false, 1], coopSetup());
  add('truce_peaceful_0_inactive', 'updateTruceFrontier', ['__COOP__', 2, false, 0], coopSetup());
  add('truce_peaceful_0_active', 'updateTruceFrontier', ['__COOP__', 2, false, 0], coopSetup({
    arrays: { truceActive: [[2, 1]] },
  }));
  add('truce_hostile_overrides', 'updateTruceFrontier', ['__COOP__', 2, true, 10], coopSetup({
    arrays: { truceActive: [[2, 1]] },
  }));
  add('truce_locked_blocks', 'updateTruceFrontier', ['__COOP__', 2, false, 5], coopSetup({
    arrays: { truceHostileLock: [[2, 2]] },
  }));
  add('truce_fac_wrap_neg1', 'updateTruceFrontier', ['__COOP__', -1, false, 2], coopSetup());
  add('truce_peaceful_frac', 'updateTruceFrontier', ['__COOP__', 4, false, 0.99], coopSetup());

  // =========================================================================
  // 13. triggerRiftSeismicQuake(engine, riftIdx, windowNum, targetCell, isCoreCell)
  // =========================================================================
  add('quake_no_m25', 'triggerRiftSeismicQuake', ['__ENGINE__', 0, 1, 100, false], engineSetup({ m25: null }));
  add('quake_no_coop', 'triggerRiftSeismicQuake', ['__ENGINE__', 0, 1, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 0: 400 }), coop: null },
  }));
  add('quake_core_protected', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, 1, 100, true], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 400 }), coop: coopSetup() },
  }));
  add('quake_initial_neg1_window_cap', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, -1, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 400 }), coop: coopSetup() },
  }));
  add('quake_window_cap_same', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, 7, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 400 }), coop: coopSetup({ arrays: { riftQuakeWindow: [[5, 7]] } }) },
  }));
  add('quake_debit_full_250', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, 1, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 400 }), coop: coopSetup() },
  }));
  add('quake_debit_partial', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, 2, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 120 }), coop: coopSetup() },
  }));
  add('quake_debit_zero', 'triggerRiftSeismicQuake', ['__ENGINE__', 5, 3, 100, false], engineSetup({
    m25: { thermalMu: makeThermal({ 5: 0 }), coop: coopSetup() },
  }));
  add('quake_rift_wrap_64', 'triggerRiftSeismicQuake', ['__ENGINE__', 64, 4, 0, false], engineSetup({
    m25: { thermalMu: makeThermal({ 0: 300 }), coop: coopSetup() },
  }));
  add('quake_rift_neg1', 'triggerRiftSeismicQuake', ['__ENGINE__', -1, 4, 0, false], engineSetup({
    m25: { thermalMu: makeThermal({ 63: 300 }), coop: coopSetup() },
  }));

  // =========================================================================
  // 14. attemptStormSteering(coop, stormIdx, curTick, targetCoreDist, pinnedSec)
  // =========================================================================
  add('storm_core_pin_blocked', 'attemptStormSteering', ['__COOP__', 3, 1000, 0.10, 31], coopSetup());
  add('storm_pinned_30_allowed', 'attemptStormSteering', ['__COOP__', 3, 1000, 0.10, 30], coopSetup());
  add('storm_dist_015_allowed', 'attemptStormSteering', ['__COOP__', 3, 1000, 0.15, 45], coopSetup());
  add('storm_refract_blocks', 'attemptStormSteering', ['__COOP__', 3, 1899, 0.50, 0], coopSetup({
    arrays: { stormSteerRefractUntil: [[3, 1900]] },
  }));
  add('storm_refract_beats_pin', 'attemptStormSteering', ['__COOP__', 3, 1899, 0.05, 60], coopSetup({
    arrays: { stormSteerRefractUntil: [[3, 1900]] },
  }));
  add('storm_refract_exact_allowed', 'attemptStormSteering', ['__COOP__', 3, 1900, 0.50, 0], coopSetup({
    arrays: { stormSteerRefractUntil: [[3, 1900]] },
  }));
  add('storm_nan_dist', 'attemptStormSteering', ['__COOP__', 3, 1000, NaN, 50], coopSetup());
  add('storm_nan_pinned', 'attemptStormSteering', ['__COOP__', 3, 1000, 0.01, NaN], coopSetup());
  add('storm_idx_wrap_19', 'attemptStormSteering', ['__COOP__', 19, 1000, 0.5, 0], coopSetup());
  add('storm_idx_neg1', 'attemptStormSteering', ['__COOP__', -1, 0, 0.5, 0], coopSetup());

  // =========================================================================
  // Seeded randomized cases (224 cases across all 14 functions)
  // =========================================================================
  const rng = createRng(0x5EED25A1);

  for (let i = 0; i < 16; i++) {
    add(`rand_ghn_${i}`, 'getHelpersNeeded', [
      randInt(rng, -3, 10),
      rng() < 0.25,
      rng() < 0.2,
    ]);
  }

  for (let i = 0; i < 8; i++) {
    add(`rand_init_${i}`, 'initM25CoopState', [randInt(rng, 1, 24)]);
  }

  for (let i = 0; i < 20; i++) {
    const fac = randInt(rng, 0, 19);
    const f = fac & 15;
    const base = f * 16;
    const preStates = [];
    const preCells = [];
    const occ = randInt(rng, 0, 16);
    for (let s = 0; s < occ; s++) {
      preStates.push([base + s, randInt(rng, 0, 3)]);
      preCells.push([base + s, randInt(rng, 0, 3071)]);
    }
    add(
      `rand_open_${i}`,
      'openCooperativeAssembly',
      [
        '__COOP__',
        fac,
        randInt(rng, 0, 3071),
        randInt(rng, 0, 9),
        randInt(rng, 0, 5),
        randInt(rng, 0, 50000),
        randInt(rng, 0, 10000),
        randInt(rng, 0, 70000),
        rng() < 0.2,
        rng() < 0.15,
      ],
      coopSetup({ arrays: { asmState: preStates, asmCell: preCells } }),
    );
  }

  for (let i = 0; i < 18; i++) {
    const slot = randInt(rng, 0, 255);
    const need = randInt(rng, 1, 10);
    const have = randInt(rng, 0, need);
    add(
      `rand_contrib_${i}`,
      'contributeAssemblyHelper',
      ['__COOP__', slot, randFloat(rng, -1, 6), rng() < 0.4],
      coopSetup({
        arrays: {
          asmState: [[slot, randInt(rng, 0, 3)]],
          asmNeed: [[slot, need]],
          asmHave: [[slot, have]],
          asmHasArchitect: [[slot, rng() < 0.35 ? 1 : 0]],
        },
      }),
    );
  }

  for (let i = 0; i < 20; i++) {
    const slot = randInt(rng, 0, 255);
    const f = Math.trunc(slot / 16);
    const deadline = randInt(rng, 100, 5000);
    const need = randInt(rng, 1, 10);
    add(
      `rand_timeout_${i}`,
      'resolveAssemblyTimeout',
      ['__COOP__', slot, deadline + randInt(rng, -50, 200)],
      coopSetup({
        arrays: {
          asmState: [[slot, rng() < 0.8 ? 1 : randInt(rng, 0, 3)]],
          asmDeadline: [[slot, deadline]],
          asmPosture: [[slot, randInt(rng, 0, 3)]],
          asmNeed: [[slot, need]],
          asmHave: [[slot, randInt(rng, 0, need)]],
          asmEscrow: [[slot * 4, randInt(rng, 0, 5000)]],
          facSeedCount: [[f, randInt(rng, 0, 3)]],
        },
      }),
    );
  }

  for (let i = 0; i < 20; i++) {
    const roles = Array.from({ length: 6 }, () => randInt(rng, 0, 25));
    const subs = Array.from({ length: 5 }, () => Number(randFloat(rng, 0, 1).toFixed(4)));
    add(`rand_imprint_${i}`, 'scoreAvatarImprint', [roles, subs]);
  }

  for (let i = 0; i < 12; i++) {
    add(`rand_memlock_${i}`, 'getAvatarMemoryLock', [randInt(rng, -5, 12)]);
  }

  for (let i = 0; i < 18; i++) {
    const fac = randInt(rng, 0, 20);
    const f = fac & 15;
    const aspect = randInt(rng, 0, 4);
    const born = randInt(rng, 0, 20000);
    add(
      `rand_reabsorb_${i}`,
      'reabsorbAvatar',
      ['__COOP__', fac, born + randInt(rng, -200, 5000), rng() < 0.25],
      coopSetup({
        arrays: {
          avAlive: [[f, rng() < 0.8 ? 1 : 0]],
          avAspect: [[f, aspect]],
          avBornTick: [[f, born]],
          avMemLock: [[f, randInt(rng, 35, 50)]],
          avImprintRaw: [[f * 5 + aspect, Number(randFloat(rng, 0, 0.4).toFixed(3))]],
        },
      }),
    );
  }

  for (let i = 0; i < 18; i++) {
    const att = randInt(rng, 0, 19);
    const vic = randInt(rng, 0, 19);
    const curTick = randInt(rng, 0, 10000);
    add(
      `rand_phage_${i}`,
      'attemptPhageInjection',
      [
        '__COOP__',
        att,
        vic,
        curTick,
        randInt(rng, 0, 1200),
        rng() < 0.2,
        rng() < 0.2,
      ],
      coopSetup({
        arrays: {
          phageCdUntil: [[att & 15, curTick + randInt(rng, -1000, 500)]],
          phageWindowCount: [[att & 15, randInt(rng, 0, 3)]],
          crisprUntil: [[vic & 15, curTick + randInt(rng, -1000, 500)]],
        },
      }),
    );
  }

  for (let i = 0; i < 20; i++) {
    const wx = Number(randFloat(rng, -1.5, 1.5).toFixed(4));
    const wy = Number(randFloat(rng, -1.1, 1.1).toFixed(4));
    const rockIdx = randInt(rng, 0, 15);
    const depositMu = randInt(rng, -50, 800);
    const rockMassMu = Array.from({ length: 24 }, () => randInt(rng, 0, 400));
    const bivouacs = Array.from({ length: randInt(rng, 0, 3) }, () => ({
      x: Number(randFloat(rng, -1, 1).toFixed(3)),
      y: Number(randFloat(rng, -0.8, 0.8).toFixed(3)),
    }));
    add(
      `rand_bolide_${i}`,
      'resolveBolideImpact',
      ['__ENGINE__', wx, wy, rockIdx, depositMu],
      engineSetup({
        m25: {
          rockMassMu,
          coop: coopSetup({ scalars: { spireCell: randInt(rng, 0, 3071), bolideCount: randInt(rng, 0, 10) } }),
        },
        bivouacs,
        geoGrid: { fill: Number(randFloat(rng, -0.05, 0.4).toFixed(4)) },
      }),
    );
  }

  for (let i = 0; i < 14; i++) {
    add(
      `rand_spire_${i}`,
      'advancePrecursorSpireDecode',
      ['__COOP__', randInt(rng, 0, 20), randInt(rng, -50, 600)],
      coopSetup({
        scalars: {
          spireProgress: randInt(rng, 0, 1000),
          spireRelicGranted: rng() < 0.2,
          spireDecodedBy: -1,
        },
      }),
    );
  }

  for (let i = 0; i < 14; i++) {
    const fac = randInt(rng, 0, 19);
    const f = fac & 15;
    add(
      `rand_truce_${i}`,
      'updateTruceFrontier',
      ['__COOP__', fac, rng() < 0.3, randInt(rng, -1, 4)],
      coopSetup({
        arrays: {
          truceActive: [[f, rng() < 0.5 ? 1 : 0]],
          truceHostileLock: [[f, randInt(rng, 0, 3)]],
        },
      }),
    );
  }

  for (let i = 0; i < 14; i++) {
    const riftIdx = randInt(rng, 0, 80);
    const ri = riftIdx & 63;
    const win = randInt(rng, 0, 12);
    const thermalMu = Array.from({ length: 64 }, () => randInt(rng, 0, 500));
    add(
      `rand_quake_${i}`,
      'triggerRiftSeismicQuake',
      ['__ENGINE__', riftIdx, win, randInt(rng, 0, 3071), rng() < 0.2],
      engineSetup({
        m25: {
          thermalMu,
          coop: coopSetup({
            arrays: { riftQuakeWindow: [[ri, rng() < 0.3 ? win : win - 1]] },
          }),
        },
      }),
    );
  }

  for (let i = 0; i < 14; i++) {
    const si = randInt(rng, 0, 20);
    const curTick = randInt(rng, 0, 10000);
    add(
      `rand_storm_${i}`,
      'attemptStormSteering',
      [
        '__COOP__',
        si,
        curTick,
        Number(randFloat(rng, 0, 0.4).toFixed(4)),
        Number(randFloat(rng, 0, 60).toFixed(2)),
      ],
      coopSetup({
        arrays: {
          stormSteerRefractUntil: [[si & 15, curTick + randInt(rng, -500, 500)]],
        },
      }),
    );
  }

  return cases;
}
