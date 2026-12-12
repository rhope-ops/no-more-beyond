/**
 * Clean-room differential test input suite for `swarm64k` pure core.
 *
 * Exports `generateInputs()` returning a deterministic array of input-only
 * test cases `{ id, fn, args, setup }` (NO expected outputs).
 *
 * Harness convention for `setup`:
 * - `setup === null`: invoke `mod[fn](...args)` directly.
 * - `setup.kind === 'pool'`:
 *     1. `const pool = mod.createSwarm64kPool();`
 *     2. If `setup.smallPool` is set (integer N):
 *          `pool.maxProbes = N;`
 *          `pool.freeTop = N;`
 *          `for (let i = 0; i < N; i++) pool.freeStack[i] = N - 1 - i;`
 *     3. Apply optional scalar overrides: `activeHives`, `maxProbes`, `freeTop`, `activeCount`.
 *     4. Apply optional `factionCounts` map (`{ [faction]: count }`).
 *     5. Execute each `{ fn: opFn, args: opArgs }` in `setup.ops || []` as `mod[opFn](pool, ...opArgs)`.
 *     6. Replace any `'__POOL__'` sentinel in `args` with `pool`, then call `mod[fn](...resolvedArgs)`.
 */

function makePrng(seed) {
  let state = seed >>> 0;
  return function nextUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function randFloat(nextU32, min, max) {
  return min + (nextU32() / 4294967296) * (max - min);
}

function randInt(nextU32, min, max) {
  return min + (nextU32() % (max - min + 1));
}

export function generateInputs() {
  const cases = [];
  const nextU32 = makePrng(0x5a64cafe);

  const push = (id, fn, args, setup = null) => {
    cases.push({ id, fn, args, setup });
  };

  // =========================================================================
  // 1. packProbeWord — boundary, bit-isolation, wrapping, truthiness, special
  // =========================================================================
  push('pack_all_zeros', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_all_max', 'packProbeWord', [7, 7, 15, 15, 3, 7, 15, 1, 1, 1, 1, 1, 15]);
  push('pack_mixed_nominal', 'packProbeWord', [5, 3, 12, 9, 2, 6, 11, 1, 0, 1, 0, 1, 15]);

  // Single-field isolation across all 13 parameters
  push('pack_iso_role', 'packProbeWord', [7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_tier', 'packProbeWord', [0, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_faction', 'packProbeWord', [0, 0, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_state', 'packProbeWord', [0, 0, 0, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_ecotype', 'packProbeWord', [0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_cargo', 'packProbeWord', [0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_repMorph', 'packProbeWord', [0, 0, 0, 0, 0, 0, 15, 0, 0, 0, 0, 0, 0]);
  push('pack_iso_airborne', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  push('pack_iso_marine', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  push('pack_iso_plasmid', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  push('pack_iso_phage', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]);
  push('pack_iso_isChain', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  push('pack_iso_heading16_msb', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8]);
  push('pack_iso_heading16_max', 'packProbeWord', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 15]);

  // Overflow, negative two's-complement wrapping, and truthiness
  push('pack_wrap_and_truthy', 'packProbeWord', [8, 9, -1, 16, 4, 8, 17, 'yes', false, 2, 0, true, 16]);
  push('pack_all_negative_one', 'packProbeWord', [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1]);
  push('pack_large_overflows', 'packProbeWord', [255, 1024, 65535, -32768, 999, -7, 2147483647, {}, [], '0', '', null, 4294967295]);
  push('pack_nan_null_undef', 'packProbeWord', [NaN, null, undefined, Infinity, -Infinity, -0, NaN, NaN, null, undefined, '', 0, NaN]);
  push('pack_fractional_inputs', 'packProbeWord', [3.9, 6.1, 14.99, -2.7, 2.5, 7.8, 15.2, 0.1, -0.0, 0.0, '1', false, 8.9]);
  push('pack_fewer_args_3', 'packProbeWord', [4, 2, 11]);
  push('pack_no_args', 'packProbeWord', []);

  // =========================================================================
  // 2. unpackProbeWord — bit boundaries, signed/unsigned, overflow, NaN
  // =========================================================================
  push('unpack_zero', 'unpackProbeWord', [0]);
  push('unpack_max_u32', 'unpackProbeWord', [4294967295]);
  push('unpack_neg_one', 'unpackProbeWord', [-1]);
  push('unpack_msb_u32', 'unpackProbeWord', [2147483648]);
  push('unpack_msb_i32_neg', 'unpackProbeWord', [-2147483648]);
  push('unpack_max_i32_pos', 'unpackProbeWord', [2147483647]);
  push('unpack_alt_aaaa', 'unpackProbeWord', [0xaaaaaaaa]);
  push('unpack_alt_5555', 'unpackProbeWord', [0x55555555]);
  push('unpack_mixed_fade', 'unpackProbeWord', [0xfadea71d]);
  push('unpack_bit_0', 'unpackProbeWord', [1]);
  push('unpack_bit_3', 'unpackProbeWord', [1 << 3]);
  push('unpack_bit_6', 'unpackProbeWord', [1 << 6]);
  push('unpack_bit_10', 'unpackProbeWord', [1 << 10]);
  push('unpack_bit_14', 'unpackProbeWord', [1 << 14]);
  push('unpack_bit_16', 'unpackProbeWord', [1 << 16]);
  push('unpack_bit_19', 'unpackProbeWord', [1 << 19]);
  push('unpack_bit_23', 'unpackProbeWord', [1 << 23]);
  push('unpack_bit_24', 'unpackProbeWord', [1 << 24]);
  push('unpack_bit_25', 'unpackProbeWord', [1 << 25]);
  push('unpack_bit_26', 'unpackProbeWord', [1 << 26]);
  push('unpack_bit_27', 'unpackProbeWord', [1 << 27]);
  push('unpack_bit_28', 'unpackProbeWord', [1 << 28]);
  push('unpack_overflow_2p32', 'unpackProbeWord', [4294967296]);
  push('unpack_overflow_2p32_plus_7', 'unpackProbeWord', [4294967303]);
  push('unpack_nan', 'unpackProbeWord', [NaN]);
  push('unpack_infinity', 'unpackProbeWord', [Infinity]);
  push('unpack_neg_infinity', 'unpackProbeWord', [-Infinity]);
  push('unpack_undefined', 'unpackProbeWord', [undefined]);
  push('unpack_fractional', 'unpackProbeWord', [123456.789]);

  // =========================================================================
  // 3. createSwarm64kPool — default initialization
  // =========================================================================
  push('create_pool_default_a', 'createSwarm64kPool', []);
  push('create_pool_default_b', 'createSwarm64kPool', []);

  // =========================================================================
  // 4. getFactionSlotQuota — boundary hives, zero/negative/NaN, custom maxProbes
  // =========================================================================
  push('quota_fresh_pool', 'getFactionSlotQuota', ['__POOL__'], { kind: 'pool' });
  push('quota_hives_0', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 0 }]);
  push('quota_hives_neg1', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: -1 }]);
  push('quota_hives_neg5', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: -5 }]);
  push('quota_hives_1', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 1 }]);
  push('quota_hives_2', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 2 }]);
  push('quota_hives_3', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 3 }]);
  push('quota_hives_4', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 4 }]);
  push('quota_hives_16', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 16 }]);
  push('quota_hives_65535', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 65535 }]);
  push('quota_hives_65536', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 65536 }]);
  push('quota_hives_fractional', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: 2.5 }]);
  push('quota_hives_nan', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: NaN }]);
  push('quota_hives_inf', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: Infinity }]);
  push('quota_hives_undef', 'getFactionSlotQuota', [{ maxProbes: 65535, activeHives: undefined }]);
  push('quota_maxProbes_0', 'getFactionSlotQuota', [{ maxProbes: 0, activeHives: 4 }]);
  push('quota_maxProbes_neg', 'getFactionSlotQuota', [{ maxProbes: -10, activeHives: 3 }]);
  push('quota_maxProbes_nan', 'getFactionSlotQuota', [{ maxProbes: NaN, activeHives: 2 }]);

  // =========================================================================
  // 5. spawnSwarm64kProbe — lifecycle, defaults, wrapping, exhaustion, quotas
  // =========================================================================
  push('spawn_fresh_full_args', 'spawnSwarm64kProbe', ['__POOL__', 0.25, -0.5, 2, 1, 3, 70], { kind: 'pool' });
  push('spawn_fresh_defaults_4args', 'spawnSwarm64kProbe', ['__POOL__', 0.1, 0.2, 0], { kind: 'pool' });
  push('spawn_fresh_5args', 'spawnSwarm64kProbe', ['__POOL__', -0.75, 0.5, 5, 4], { kind: 'pool' });
  push('spawn_fresh_6args', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 15, 6, 4], { kind: 'pool' });
  push('spawn_faction_wrap_18', 'spawnSwarm64kProbe', ['__POOL__', 0.5, 0.5, 18, 2, 1, 5], { kind: 'pool' });
  push('spawn_faction_neg1', 'spawnSwarm64kProbe', ['__POOL__', -0.1, -0.2, -1, 0, 0, 0], { kind: 'pool' });
  push('spawn_tier_unmasked_hp', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 1, 0, 10, 0], { kind: 'pool' });
  push('spawn_tier_negative', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 1, 0, -2, 0], { kind: 'pool' });
  push('spawn_tier_nan', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 1, 0, NaN, 0], { kind: 'pool' });
  push('spawn_goal_mask_63', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 3, 0, 0, 63], { kind: 'pool' });
  push('spawn_goal_mask_64', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 3, 0, 0, 64], { kind: 'pool' });
  push('spawn_goal_neg1', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 3, 0, 0, -1], { kind: 'pool' });
  push('spawn_coords_nan_inf', 'spawnSwarm64kProbe', ['__POOL__', NaN, Infinity, 4, 1, 2, 3], { kind: 'pool' });
  push('spawn_exhausted_freeTop_0', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    freeTop: 0,
    activeCount: 65535,
  });
  push('spawn_exhausted_freeTop_neg', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    freeTop: -1,
    activeCount: 65535,
  });
  // Single hive at last free slot (allowed)
  push('spawn_single_hive_last_slot', 'spawnSwarm64kProbe', ['__POOL__', 0.3, -0.3, 0, 2, 1, 4], {
    kind: 'pool',
    activeHives: 1,
    freeTop: 1,
    activeCount: 65534,
    factionCounts: { 0: 65534 },
  });
  // Two-hive remainder borrowing at 65535 scale
  push('spawn_2hive_65535_borrow_remainder', 'spawnSwarm64kProbe', ['__POOL__', 0.1, 0.1, 0, 0, 0, 0], {
    kind: 'pool',
    activeHives: 2,
    freeTop: 32768,
    activeCount: 32767,
    factionCounts: { 0: 32767 },
  });
  push('spawn_2hive_65535_deny_over_reserve', 'spawnSwarm64kProbe', ['__POOL__', 0.1, 0.1, 0, 0, 0, 0], {
    kind: 'pool',
    activeHives: 2,
    freeTop: 32767,
    activeCount: 32768,
    factionCounts: { 0: 32768 },
  });
  push('spawn_2hive_65535_other_faction_allowed', 'spawnSwarm64kProbe', ['__POOL__', 0.1, 0.1, 1, 0, 0, 0], {
    kind: 'pool',
    activeHives: 2,
    freeTop: 32767,
    activeCount: 32768,
    factionCounts: { 0: 32768, 1: 0 },
  });
  // Small custom pool (maxProbes = 4, activeHives = 2 -> quota = 2)
  push('spawn_small4_2hive_fac0_3rd_denied', 'spawnSwarm64kProbe', ['__POOL__', 0.2, 0.2, 0, 0, 0, 0], {
    kind: 'pool',
    smallPool: 4,
    activeHives: 2,
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0.0, 0.0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0.1, 0.1, 0, 0, 0, 0] },
    ],
  });
  push('spawn_small4_2hive_fac1_allowed', 'spawnSwarm64kProbe', ['__POOL__', 0.2, 0.2, 1, 0, 0, 0], {
    kind: 'pool',
    smallPool: 4,
    activeHives: 2,
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0.0, 0.0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0.1, 0.1, 0, 0, 0, 0] },
    ],
  });
  // Small custom pool (maxProbes = 10, activeHives = 3 -> quota = 3, remainder = 1)
  push('spawn_small10_3hive_borrow_1', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    smallPool: 10,
    activeHives: 3,
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
    ],
  });
  push('spawn_small10_3hive_deny_2nd_borrow', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    smallPool: 10,
    activeHives: 3,
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
    ],
  });
  // Other factions already exceeded their combined quota (reserveOther = 0)
  push('spawn_4hive_other_exceeds_needed', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    smallPool: 16,
    activeHives: 4,
    freeTop: 2,
    activeCount: 14,
    factionCounts: { 0: 4, 1: 10 },
  });
  // LIFO reuse after kill
  push('spawn_lifo_reuse_slot_1', 'spawnSwarm64kProbe', ['__POOL__', 0.9, -0.9, 7, 3, 2, 12], {
    kind: 'pool',
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0.1, 0.1, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0.2, 0.2, 1, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0.3, 0.3, 2, 0, 0, 0] },
      { fn: 'killSwarm64kProbe', args: [1] },
    ],
  });
  // activeHives <= 0 disables reserve check
  push('spawn_activeHives_zero_no_reserve', 'spawnSwarm64kProbe', ['__POOL__', 0.0, 0.0, 0, 0, 0, 0], {
    kind: 'pool',
    smallPool: 4,
    activeHives: 0,
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] },
    ],
  });

  // =========================================================================
  // 6. killSwarm64kProbe — valid, dead, double-kill, OOB, NaN, clamp
  // =========================================================================
  push('kill_valid_slot_0', 'killSwarm64kProbe', ['__POOL__', 0], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0.1, 0.2, 3, 1, 2, 4] }],
  });
  push('kill_valid_middle_slot', 'killSwarm64kProbe', ['__POOL__', 1], {
    kind: 'pool',
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0.1, 0.1, 0, 0, 0, 0] },
      { fn: 'spawnSwarm64kProbe', args: [0.2, 0.2, 18, 2, 1, 5] },
      { fn: 'spawnSwarm64kProbe', args: [0.3, 0.3, 2, 0, 0, 0] },
    ],
  });
  push('kill_already_dead_fresh', 'killSwarm64kProbe', ['__POOL__', 0], { kind: 'pool' });
  push('kill_double_kill_slot_0', 'killSwarm64kProbe', ['__POOL__', 0], {
    kind: 'pool',
    ops: [
      { fn: 'spawnSwarm64kProbe', args: [0.1, 0.2, 5, 1, 1, 1] },
      { fn: 'killSwarm64kProbe', args: [0] },
    ],
  });
  push('kill_null_probe_65535', 'killSwarm64kProbe', ['__POOL__', 65535], { kind: 'pool' });
  push('kill_oob_65536', 'killSwarm64kProbe', ['__POOL__', 65536], { kind: 'pool' });
  push('kill_neg_1', 'killSwarm64kProbe', ['__POOL__', -1], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] }],
  });
  push('kill_nan', 'killSwarm64kProbe', ['__POOL__', NaN], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] }],
  });
  push('kill_infinity', 'killSwarm64kProbe', ['__POOL__', Infinity], { kind: 'pool' });
  push('kill_undefined', 'killSwarm64kProbe', ['__POOL__', undefined], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] }],
  });
  push('kill_fractional_idx', 'killSwarm64kProbe', ['__POOL__', 0.5], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] }],
  });
  push('kill_factionCount_already_zero_clamp', 'killSwarm64kProbe', ['__POOL__', 0], {
    kind: 'pool',
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 4, 0, 0, 0] }],
    factionCounts: { 4: 0 },
  });
  push('kill_small_pool_oob_eq_maxProbes', 'killSwarm64kProbe', ['__POOL__', 4], {
    kind: 'pool',
    smallPool: 4,
    ops: [{ fn: 'spawnSwarm64kProbe', args: [0, 0, 0, 0, 0, 0] }],
  });

  // =========================================================================
  // 7. computeSunVector — cardinal phases, flags, negative/large/NaN/Inf
  // =========================================================================
  push('sun_t0_default', 'computeSunVector', [0]);
  push('sun_t90', 'computeSunVector', [90, false, false]);
  push('sun_t180', 'computeSunVector', [180, false, false]);
  push('sun_t270', 'computeSunVector', [270, false, false]);
  push('sun_t360_wrap', 'computeSunVector', [360, false, false]);
  push('sun_t_neg90', 'computeSunVector', [-90, false, false]);
  push('sun_t_neg360', 'computeSunVector', [-360, false, false]);
  push('sun_reduced_motion', 'computeSunVector', [180, true, false]);
  push('sun_tidally_locked', 'computeSunVector', [999, false, true]);
  push('sun_both_flags_true', 'computeSunVector', [45, true, true]);
  push('sun_reduced_motion_nan_time', 'computeSunVector', [NaN, true, false]);
  push('sun_tidally_locked_inf_time', 'computeSunVector', [Infinity, false, true]);
  push('sun_truthy_nonbool_flags', 'computeSunVector', [120, 'yes', 0]);
  push('sun_falsy_nonbool_flags', 'computeSunVector', [120, '', null]);
  push('sun_neg_zero', 'computeSunVector', [-0]);
  push('sun_large_time', 'computeSunVector', [1e9, false, false]);
  push('sun_nan_time', 'computeSunVector', [NaN, false, false]);
  push('sun_inf_time', 'computeSunVector', [Infinity, false, false]);
  push('sun_neg_inf_time', 'computeSunVector', [-Infinity, false, false]);

  // =========================================================================
  // 8. isPointNightside — cardinal normals, terminator, epsilon, NaN/Inf
  // =========================================================================
  push('night_sunX_dayside', 'isPointNightside', [0.5, 0, { x: 1, y: 0, z: 0 }]);
  push('night_sunX_nightside', 'isPointNightside', [-0.5, 0, { x: 1, y: 0, z: 0 }]);
  push('night_sunX_terminator_0', 'isPointNightside', [0, 0, { x: 1, y: 0, z: 0 }]);
  push('night_sunX_terminator_1', 'isPointNightside', [1, 0, { x: 1, y: 0, z: 0 }]);
  push('night_sunZ_dayside', 'isPointNightside', [0, 0, { x: 0, y: 0, z: 1 }]);
  push('night_sunZ_nightside', 'isPointNightside', [1, 0, { x: 0, y: 0, z: 1 }]);
  push('night_sunZ_terminator_pos', 'isPointNightside', [0.5, 0, { x: 0, y: 0, z: 1 }]);
  push('night_sunZ_terminator_neg', 'isPointNightside', [-0.5, 0, { x: 0, y: 0, z: 1 }]);
  push('night_sunY_north_pole', 'isPointNightside', [0, 0.85, { x: 0, y: 1, z: 0 }]);
  push('night_sunY_south_pole', 'isPointNightside', [0, -0.85, { x: 0, y: 1, z: 0 }]);
  push('night_sunY_equator_term', 'isPointNightside', [0.25, 0, { x: 0, y: 1, z: 0 }]);
  push('night_eps_pos_dayside', 'isPointNightside', [1e-12, 0, { x: 1, y: 0, z: 0 }]);
  push('night_eps_neg_nightside', 'isPointNightside', [-1e-12, 0, { x: 1, y: 0, z: 0 }]);
  push('night_zero_sunvec', 'isPointNightside', [0.3, 0.2, { x: 0, y: 0, z: 0 }]);
  push('night_nonunit_sunvec', 'isPointNightside', [-0.4, -0.3, { x: 2, y: -3, z: 4 }]);
  push('night_wrap_wx_gt1', 'isPointNightside', [2.5, 0, { x: 1, y: 0, z: 0 }]);
  push('night_wrap_wx_lt_neg1', 'isPointNightside', [-2.5, 0, { x: 1, y: 0, z: 0 }]);
  push('night_nan_wx', 'isPointNightside', [NaN, 0, { x: 1, y: 0, z: 0 }]);
  push('night_nan_wy', 'isPointNightside', [0.5, NaN, { x: 1, y: 0, z: 0 }]);
  push('night_nan_sunvec', 'isPointNightside', [0.5, 0, { x: NaN, y: 0, z: 0 }]);
  push('night_inf_wx', 'isPointNightside', [Infinity, 0, { x: 1, y: 0, z: 0 }]);

  // =========================================================================
  // 9. applyNightsideSolarTrim — floor boundary, dayside, immune, special
  // =========================================================================
  push('trim_night_above_floor', 'applyNightsideSolarTrim', [10.0, true, false]);
  push('trim_night_exact_4_3', 'applyNightsideSolarTrim', [4 / 3, true, false]);
  push('trim_night_just_above_4_3', 'applyNightsideSolarTrim', [4 / 3 + 1e-12, true, false]);
  push('trim_night_just_below_4_3', 'applyNightsideSolarTrim', [4 / 3 - 1e-12, true, false]);
  push('trim_night_below_floor_1_2', 'applyNightsideSolarTrim', [1.2, true, false]);
  push('trim_night_below_floor_0_5', 'applyNightsideSolarTrim', [0.5, true, false]);
  push('trim_night_zero', 'applyNightsideSolarTrim', [0.0, true, false]);
  push('trim_night_neg_zero', 'applyNightsideSolarTrim', [-0.0, true, false]);
  push('trim_night_negative', 'applyNightsideSolarTrim', [-5.0, true, false]);
  push('trim_day_below_1', 'applyNightsideSolarTrim', [0.5, false, false]);
  push('trim_day_zero', 'applyNightsideSolarTrim', [0.0, false, false]);
  push('trim_day_negative', 'applyNightsideSolarTrim', [-3.0, false, false]);
  push('trim_day_default_3rd', 'applyNightsideSolarTrim', [4.0, false]);
  push('trim_night_default_3rd', 'applyNightsideSolarTrim', [4.0, true]);
  push('trim_immune_below_1', 'applyNightsideSolarTrim', [0.5, true, true]);
  push('trim_immune_above_1', 'applyNightsideSolarTrim', [10.0, true, true]);
  push('trim_immune_negative', 'applyNightsideSolarTrim', [-2.0, true, true]);
  push('trim_night_nan', 'applyNightsideSolarTrim', [NaN, true, false]);
  push('trim_day_nan', 'applyNightsideSolarTrim', [NaN, false, false]);
  push('trim_night_inf', 'applyNightsideSolarTrim', [Infinity, true, false]);
  push('trim_night_neg_inf', 'applyNightsideSolarTrim', [-Infinity, true, false]);
  push('trim_truthy_nonbool', 'applyNightsideSolarTrim', [8.0, 1, 0]);
  push('trim_truthy_immune_nonbool', 'applyNightsideSolarTrim', [0.25, 'night', 'immune']);

  // =========================================================================
  // 10. Seeded Randomized Cases (210 cases across all functions)
  // =========================================================================

  // 30 randomized packProbeWord
  for (let i = 0; i < 30; i++) {
    const role = randInt(nextU32, -4, 15);
    const tier = randInt(nextU32, -4, 15);
    const faction = randInt(nextU32, -8, 31);
    const state = randInt(nextU32, -8, 31);
    const ecotype = randInt(nextU32, -2, 7);
    const cargo = randInt(nextU32, -4, 15);
    const repMorph = randInt(nextU32, -8, 31);
    const airborne = nextU32() & 1;
    const marine = (nextU32() & 1) === 1;
    const plasmid = nextU32() % 3;
    const phage = nextU32() & 1;
    const isChain = (nextU32() & 1) === 1;
    const heading16 = randInt(nextU32, -8, 31);
    push(`rand_pack_${i}`, 'packProbeWord', [
      role, tier, faction, state, ecotype, cargo, repMorph,
      airborne, marine, plasmid, phage, isChain, heading16,
    ]);
  }

  // 25 randomized unpackProbeWord
  for (let i = 0; i < 25; i++) {
    const raw = nextU32();
    const w = i % 5 === 0 ? (raw | 0) : raw; // mix signed and unsigned 32-bit
    push(`rand_unpack_${i}`, 'unpackProbeWord', [w]);
  }

  // 20 randomized getFactionSlotQuota
  for (let i = 0; i < 20; i++) {
    const maxProbes = i % 4 === 0 ? 65535 : randInt(nextU32, 0, 100000);
    const activeHives = randInt(nextU32, -3, 24);
    push(`rand_quota_${i}`, 'getFactionSlotQuota', [{ maxProbes, activeHives }]);
  }

  // 30 randomized spawnSwarm64kProbe
  for (let i = 0; i < 30; i++) {
    const smallPool = randInt(nextU32, 4, 32);
    const activeHives = randInt(nextU32, 1, 6);
    const opCount = randInt(nextU32, 0, Math.min(smallPool, 10));
    const ops = [];
    for (let j = 0; j < opCount; j++) {
      if (j > 1 && nextU32() % 4 === 0) {
        ops.push({ fn: 'killSwarm64kProbe', args: [randInt(nextU32, 0, j - 1)] });
      } else {
        ops.push({
          fn: 'spawnSwarm64kProbe',
          args: [
            randFloat(nextU32, -1, 1),
            randFloat(nextU32, -0.85, 0.85),
            randInt(nextU32, 0, 15),
            randInt(nextU32, 0, 7),
            randInt(nextU32, 0, 5),
            randInt(nextU32, 0, 63),
          ],
        });
      }
    }
    push(
      `rand_spawn_${i}`,
      'spawnSwarm64kProbe',
      [
        '__POOL__',
        randFloat(nextU32, -2, 2),
        randFloat(nextU32, -1, 1),
        randInt(nextU32, -4, 24),
        randInt(nextU32, 0, 10),
        randInt(nextU32, -1, 8),
        randInt(nextU32, -4, 96),
      ],
      { kind: 'pool', smallPool, activeHives, ops }
    );
  }

  // 25 randomized killSwarm64kProbe
  for (let i = 0; i < 25; i++) {
    const smallPool = randInt(nextU32, 4, 24);
    const spawns = randInt(nextU32, 1, Math.min(smallPool, 8));
    const ops = [];
    for (let j = 0; j < spawns; j++) {
      ops.push({
        fn: 'spawnSwarm64kProbe',
        args: [
          randFloat(nextU32, -1, 1),
          randFloat(nextU32, -0.85, 0.85),
          randInt(nextU32, 0, 20),
          randInt(nextU32, 0, 7),
          randInt(nextU32, 0, 4),
          randInt(nextU32, 0, 63),
        ],
      });
    }
    if (spawns > 2 && nextU32() % 3 === 0) {
      ops.push({ fn: 'killSwarm64kProbe', args: [randInt(nextU32, 0, spawns - 1)] });
    }
    const targetIdx = randInt(nextU32, -2, smallPool + 2);
    push(`rand_kill_${i}`, 'killSwarm64kProbe', ['__POOL__', targetIdx], {
      kind: 'pool',
      smallPool,
      ops,
    });
  }

  // 25 randomized computeSunVector
  for (let i = 0; i < 25; i++) {
    const t = randFloat(nextU32, -1000, 5000);
    const reduced = nextU32() % 5 === 0;
    const locked = nextU32() % 5 === 0;
    push(`rand_sun_${i}`, 'computeSunVector', [t, reduced, locked]);
  }

  // 30 randomized isPointNightside
  for (let i = 0; i < 30; i++) {
    const wx = randFloat(nextU32, -1.5, 1.5);
    const wy = randFloat(nextU32, -0.9, 0.9);
    const sx = randFloat(nextU32, -1, 1);
    const sy = randFloat(nextU32, -1, 1);
    const sz = randFloat(nextU32, -1, 1);
    push(`rand_night_${i}`, 'isPointNightside', [wx, wy, { x: sx, y: sy, z: sz }]);
  }

  // 25 randomized applyNightsideSolarTrim
  for (let i = 0; i < 25; i++) {
    const base = randFloat(nextU32, -5, 25);
    const isNight = (nextU32() & 1) === 1;
    const immune = nextU32() % 4 === 0;
    push(`rand_trim_${i}`, 'applyNightsideSolarTrim', [base, isNight, immune]);
  }

  return cases;
}
