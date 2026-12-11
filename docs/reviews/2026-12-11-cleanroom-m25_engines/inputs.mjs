/**
 * Cleanroom deterministic test input suite for `src/sim/m25_engines.js`.
 *
 * Generated strictly from `spec.md` (inputs ONLY — zero expected outputs).
 *
 * Case format: `{ id, fn, args, setup }`
 *
 * Serializable `setup` kinds and argument sentinels:
 * - `setup: null`
 *     No pre-built state; `args` are passed directly.
 * - `setup: { kind: "engState", maxFactions?, patch?, fillSpores?, omitTargetFac? }`
 *     Constructs `s = initM25EnginesState(maxFactions)` (default `16`), applies optional
 *     `fillSpores: { count, state, owner, caste, t? }` to slots `0..count-1`, applies
 *     optional `patch: { [arrayName]: [[idx, val], ...] }` and scalar patches (e.g. `ventCount`),
 *     and deletes `s.schismTargetFac` if `omitTargetFac` is true.
 *     Sentinel `"$ENG_STATE"` in `args` is replaced with `s`.
 * - `setup: { kind: "engine", maxFactions?, omitEngines?, omitTraceMu?, omitTrace0Mu?,
 *             omitVentMu?, omitGeo?, traceMuFill?, trace0MuFill?, traceMuPatch?,
 *             trace0MuPatch?, ventMuFill?, ventMuPatch?, engPatch?, geoMode?,
 *             geoW?, geoH?, geoSeed?, prefillVents? }`
 *     Constructs a mock `engine` object:
 *       - `m25.traceMu`: `Int32Array(576)` (unless `omitTraceMu`), filled with `traceMuFill ?? 0` + `traceMuPatch`
 *       - `m25.trace0Mu`: `Int32Array(576)` (unless `omitTrace0Mu`), filled with `trace0MuFill ?? 0` + `trace0MuPatch`
 *       - `m25.ventMu`: `Int32Array(64)` (unless `omitVentMu`), filled with `ventMuFill ?? 0` + `ventMuPatch`
 *       - `m25.engines`: `initM25EnginesState(maxFactions)` (unless `omitEngines`), patched with `engPatch`
 *         (if `prefillVents`, fills `ventCells` with `1..64`, `ventMu` with `999`, `ventCount = 5`)
 *       - `_geoW`, `_geoH`, `_geoGrid`: `Float32Array((geoW || 256) * (geoH || 192))` (unless `omitGeo`),
 *         populated according to `geoMode`:
 *           `"dry"` -> `0.0`, `"boundary_neg015"` -> `-0.15`, `"below_neg015"` -> `-0.1501`,
 *           `"ocean"` -> `-0.5`, `"checker"` -> alternating `-0.4` / `0.2`,
 *           `"seeded"` -> deterministic LCG values in `[-0.6, 0.4]` from `geoSeed`.
 *     Sentinel `"$ENGINE"` in `args` is replaced with `engine`.
 * - `setup: { kind: "recorder", seed?, mutators?, prefillCount? }`
 *     Constructs `rec = createReplayRecorder(seed, mutators)` and pushes `prefillCount`
 *     synthetic `[i, i & 7, 0, 0]` entries into `rec.inputs`.
 *     Sentinel `"$RECORDER"` in `args` is replaced with `rec`.
 * - `setup: { kind: "replayPayload", useValidVersion?, versionOverride?, asJson?,
 *             seed?, mutators?, inputs?, inputCount?, padStringLen?, padObjChars? }`
 *     Builds a replay payload object (using `createReplayRecorder(0, []).m25Version` when
 *     `useValidVersion` is true, else `versionOverride`), sets `seed`, `mutators`, `inputs`
 *     (generating `inputCount` tuples `[i, 1, 0, 0]` if `inputCount` is specified), optionally
 *     attaches `pad: "x".repeat(padObjChars)` to test object size caps, and serializes with
 *     `JSON.stringify` when `asJson` is true (optionally padding with trailing spaces to
 *     exact length `padStringLen`).
 *     Sentinel `"$REPLAY_PAYLOAD"` in `args` is replaced with the built payload.
 */

const VALID_MUTATORS = ["TIDAL", "ARCH", "BOMB", "PANTHEON", "SANDBOX", "ZEN"];
const INVALID_MUTATORS = ["BOGUS", "HYPER", "ZERO", "ULTRA", "", "123", "TIDAL2"];

function createPrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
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

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function generateInputs() {
  const cases = [];
  const add = (id, fn, args, setup = null) => {
    cases.push({ id, fn, args, setup });
  };

  // =========================================================================
  // 1. TARGETED BOUNDARY, EDGE, AND MALFORMED CASES
  // =========================================================================

  // --- 3.1 initM25EnginesState ---
  add("init_default", "initM25EnginesState", []);
  add("init_undef", "initM25EnginesState", [undefined]);
  add("init_16", "initM25EnginesState", [16]);
  add("init_4", "initM25EnginesState", [4]);
  add("init_1", "initM25EnginesState", [1]);
  add("init_0", "initM25EnginesState", [0]);
  add("init_32", "initM25EnginesState", [32]);
  add("init_float", "initM25EnginesState", [3.9]);
  add("init_nan", "initM25EnginesState", [NaN]);

  // --- 3.2 resetMycelialLeachWindow ---
  add("reset_leach_null", "resetMycelialLeachWindow", [null]);
  add("reset_leach_undef", "resetMycelialLeachWindow", [undefined]);
  add("reset_leach_empty_obj", "resetMycelialLeachWindow", [{}]);
  add("reset_leach_null_arr", "resetMycelialLeachWindow", [{ leachWindowUsed: null }]);
  add(
    "reset_leach_nonzero",
    "resetMycelialLeachWindow",
    ["$ENG_STATE"],
    { kind: "engState", maxFactions: 16, patch: { leachWindowUsed: [[0, 500], [7, 120], [47, -99]] } }
  );
  add(
    "reset_leach_small_fac",
    "resetMycelialLeachWindow",
    ["$ENG_STATE"],
    { kind: "engState", maxFactions: 2, patch: { leachWindowUsed: [[0, 1], [5, 99999]] } }
  );

  // --- 3.3 stepMycelialLeachBlock ---
  add("leach_null_engine", "stepMycelialLeachBlock", [null, 0, 0, 0, 4, 1.0, 1.0, 0.5]);
  add("leach_empty_engine", "stepMycelialLeachBlock", [{}, 0, 0, 0, 4, 1.0, 1.0, 0.5]);
  add(
    "leach_missing_traceMu",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, 1.0, 1.0, 0.5],
    { kind: "engine", omitTraceMu: true, trace0MuFill: 1000 }
  );
  add(
    "leach_missing_trace0Mu",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, 1.0, 1.0, 0.5],
    { kind: "engine", omitTrace0Mu: true, traceMuFill: 1000 }
  );
  add(
    "leach_zero_probes",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 0, 1.0, 1.0, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_neg_probes",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, -2, 1.0, 1.0, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_nan_dc",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, NaN, 1.0, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_inf_mult",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, 1.0, Infinity, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_neg_dt",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, 1.0, 1.0, -0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_nan_block",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, NaN, 0, 4, 1.0, 1.0, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_inf_tier",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, Infinity, 4, 1.0, 1.0, 0.5],
    { kind: "engine", traceMuFill: 1000, trace0MuFill: 1000 }
  );
  add(
    "leach_basic_t0_defaults",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 4, 1.0],
    { kind: "engine", traceMuPatch: [[0, 1000]], trace0MuPatch: [[0, 1000]] }
  );
  add(
    "leach_clamps_and_cap_t2",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 1, 2, 10, 2.0, 3.0, 1.0],
    {
      kind: "engine",
      traceMuPatch: [[5, 10]],
      trace0MuPatch: [[5, 1000]],
      engPatch: { leachWindowUsed: [[2, 295]] },
    }
  );
  add(
    "leach_neg_wrap_indices",
    "stepMycelialLeachBlock",
    ["$ENGINE", -1, -1, -1, 3, 0.8, 1.5, 0.5],
    {
      kind: "engine",
      traceMuPatch: [[191 * 3 + 2, 500]],
      trace0MuPatch: [[191 * 3 + 2, 1000]],
    }
  );
  add(
    "leach_no_engines_uncapped",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 6, 1.0, 2.0, 10.0],
    {
      kind: "engine",
      omitEngines: true,
      traceMuPatch: [[0, 5000]],
      trace0MuPatch: [[0, 5000]],
    }
  );
  add(
    "leach_cap_slot_oob_small_fac",
    "stepMycelialLeachBlock",
    ["$ENGINE", 5, 0, 1, 6, 1.0, 1.0, 5.0],
    {
      kind: "engine",
      maxFactions: 2,
      traceMuPatch: [[1, 2000]],
      trace0MuPatch: [[1, 2000]],
    }
  );
  add(
    "leach_avail_zero",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 1, 4, 1.0, 1.0, 0.5],
    { kind: "engine", traceMuPatch: [[1, 0]], trace0MuPatch: [[1, 1000]] }
  );
  add(
    "leach_tiny_want_floor_zero",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 2, 1, 0.01, 0.5, 0.1],
    { kind: "engine", traceMuPatch: [[2, 500]], trace0MuPatch: [[2, 500]] }
  );
  add(
    "leach_orig_zero_rf_floor",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 2, 1, 2, 0.5, 0.5, 1.0],
    { kind: "engine", traceMuPatch: [[7, 100]], trace0MuPatch: [[7, 0]] }
  );
  add(
    "leach_cap_already_exceeded",
    "stepMycelialLeachBlock",
    ["$ENGINE", 0, 0, 0, 6, 1.0, 1.0, 1.0],
    {
      kind: "engine",
      traceMuPatch: [[0, 1000]],
      trace0MuPatch: [[0, 1000]],
      engPatch: { leachWindowUsed: [[0, 1600]] },
    }
  );

  // --- 3.4 verifyPlanetMassLedger ---
  add("ledger_null", "verifyPlanetMassLedger", [null]);
  add("ledger_undef", "verifyPlanetMassLedger", [undefined]);
  add("ledger_array", "verifyPlanetMassLedger", [[]]);
  add("ledger_string", "verifyPlanetMassLedger", ["ledger"]);
  add("ledger_number", "verifyPlanetMassLedger", [42]);
  add("ledger_empty", "verifyPlanetMassLedger", [{}]);
  add("ledger_balanced_partial", "verifyPlanetMassLedger", [
    { M0: 1000, rockIn: 200, veins: 500, traceMu: 300, inventories: 400 },
  ]);
  add("ledger_balanced_all_12", "verifyPlanetMassLedger", [
    {
      M0: 1000,
      rockIn: 550,
      veins: 100,
      traceMu: 110,
      ventMu: 120,
      thermalMu: 130,
      inventories: 140,
      probeBodies: 150,
      structures: 160,
      wrecks: 170,
      burned: 180,
      exported: 290,
      extraIgnored: -999,
    },
  ]);
  add("ledger_unbalanced_pos", "verifyPlanetMassLedger", [{ M0: 1000, veins: 950 }]);
  add("ledger_unbalanced_neg", "verifyPlanetMassLedger", [{ M0: 500, veins: 600 }]);
  add("ledger_neg_rhs_bucket", "verifyPlanetMassLedger", [{ M0: 100, veins: 100, burned: -5 }]);
  add("ledger_neg_lhs_bucket", "verifyPlanetMassLedger", [{ M0: -10, rockIn: 100, veins: 100 }]);
  add("ledger_float_value", "verifyPlanetMassLedger", [{ M0: 100.5, veins: 100.5 }]);
  add("ledger_nan_value", "verifyPlanetMassLedger", [{ M0: 100, veins: 100, wrecks: NaN }]);
  add("ledger_inf_value", "verifyPlanetMassLedger", [{ M0: Infinity, veins: 0 }]);
  add("ledger_unsafe_int", "verifyPlanetMassLedger", [
    { M0: Number.MAX_SAFE_INTEGER + 1, veins: Number.MAX_SAFE_INTEGER + 1 },
  ]);
  add("ledger_max_safe_int", "verifyPlanetMassLedger", [
    { M0: Number.MAX_SAFE_INTEGER, veins: Number.MAX_SAFE_INTEGER },
  ]);
  add("ledger_string_val", "verifyPlanetMassLedger", [{ M0: "100", veins: 100 }]);
  add("ledger_null_val", "verifyPlanetMassLedger", [{ M0: 100, rockIn: null, veins: 100 }]);

  // --- 3.5 launchEndospore ---
  add("spore_null_state", "launchEndospore", [null, 0, 0, 0, 0, 0.1, 0, 0.2]);
  add("spore_empty_state", "launchEndospore", [{}, 0, 0, 0, 0, 0.1, 0, 0.2]);
  add(
    "spore_valid_max_dist",
    "launchEndospore",
    ["$ENG_STATE", 2, 1, 0, 0, 0.45, 0, 0.25, false, 12],
    { kind: "engState" }
  );
  add(
    "spore_valid_zero_dist",
    "launchEndospore",
    ["$ENG_STATE", 2, 4, 0.1, 0.1, 0.1, 0.1, 0.12],
    { kind: "engState" }
  );
  add(
    "spore_valid_caste0",
    "launchEndospore",
    ["$ENG_STATE", 0, 0, 0.2, 0.2, 0.4, 0.4, 0.5],
    { kind: "engState" }
  );
  add(
    "spore_invalid_caste2",
    "launchEndospore",
    ["$ENG_STATE", 0, 2, 0, 0, 0.1, 0, 0.2],
    { kind: "engState" }
  );
  add(
    "spore_invalid_caste_str",
    "launchEndospore",
    ["$ENG_STATE", 0, "0", 0, 0, 0.1, 0, 0.2],
    { kind: "engState" }
  );
  add(
    "spore_nan_coords",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, NaN, 0, 0.1, 0, 0.2],
    { kind: "engState" }
  );
  add(
    "spore_inf_coords",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, Infinity, 0, 0.2],
    { kind: "engState" }
  );
  add(
    "spore_hostile_too_close",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.1, 0, 0.119999],
    { kind: "engState" }
  );
  add(
    "spore_hostile_nan",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.1, 0, NaN],
    { kind: "engState" }
  );
  add(
    "spore_in_hostile_relay",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.1, 0, 0.3, true],
    { kind: "engState" }
  );
  add(
    "spore_dist_within_eps",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.45 + 5e-10, 0, 0.3],
    { kind: "engState" }
  );
  add(
    "spore_dist_over_eps",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.45 + 1e-8, 0, 0.3],
    { kind: "engState" }
  );
  add(
    "spore_cap_zero",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.1, 0, 0.3, false, 0],
    { kind: "engState" }
  );
  add(
    "spore_cap_neg",
    "launchEndospore",
    ["$ENG_STATE", 0, 1, 0, 0, 0.1, 0, 0.3, false, -5],
    { kind: "engState" }
  );
  add(
    "spore_cap_nan_defaults_12",
    "launchEndospore",
    ["$ENG_STATE", 3, 1, 0, 0, 0.1, 0, 0.3, false, NaN],
    { kind: "engState", fillSpores: { count: 11, state: 2, owner: 3, caste: 1 } }
  );
  add(
    "spore_cap_reached_dormant_and_flight",
    "launchEndospore",
    ["$ENG_STATE", 3, 1, 0, 0, 0.1, 0, 0.3, false, 12],
    { kind: "engState", fillSpores: { count: 12, state: 2, owner: 3, caste: 1 } }
  );
  add(
    "spore_cap_clamped_at_12",
    "launchEndospore",
    ["$ENG_STATE", 3, 1, 0, 0, 0.1, 0, 0.3, false, 50],
    { kind: "engState", fillSpores: { count: 12, state: 1, owner: 3, caste: 0 } }
  );
  add(
    "spore_pool_full_256",
    "launchEndospore",
    ["$ENG_STATE", 1, 1, 0, 0, 0.1, 0, 0.3, false, 12],
    { kind: "engState", fillSpores: { count: 256, state: 1, owner: 0, caste: 0 } }
  );
  add(
    "spore_owner_mask_neg1_lowest_free",
    "launchEndospore",
    ["$ENG_STATE", -1, 4, 0, 0, 0.2, 0.2, 0.5],
    { kind: "engState", patch: { spState: [[0, 1], [1, 2], [3, 1]], spOwner: [[0, 15], [1, 15], [3, 2]] } }
  );

  // --- 3.6 stepEndospores ---
  add("step_spores_null", "stepEndospores", [null]);
  add("step_spores_empty_obj", "stepEndospores", [{}]);
  add("step_spores_all_free", "stepEndospores", ["$ENG_STATE"], { kind: "engState" });
  add(
    "step_spores_decrement_no_land",
    "stepEndospores",
    ["$ENG_STATE"],
    { kind: "engState", patch: { spState: [[0, 1]], spT: [[0, 2]], spTx: [[0, 0.5]], spTy: [[0, 0.25]] } }
  );
  add(
    "step_spores_land_t1_and_t0",
    "stepEndospores",
    ["$ENG_STATE"],
    {
      kind: "engState",
      patch: {
        spState: [[0, 1], [5, 1], [10, 2], [255, 1]],
        spT: [[0, 1], [5, 0], [10, 0], [255, 10]],
        spTx: [[0, 0.5], [5, -0.25], [255, 0.9]],
        spTy: [[0, 0.75], [5, 0.125], [255, -0.9]],
      },
    }
  );
  add(
    "step_spores_already_dormant",
    "stepEndospores",
    ["$ENG_STATE"],
    { kind: "engState", fillSpores: { count: 5, state: 2, owner: 1, caste: 0, t: 0 } }
  );

  // --- 3.7 claimOrbitalRock ---
  add("rock_null", "claimOrbitalRock", [null, 0, 0, 10]);
  add("rock_empty_obj", "claimOrbitalRock", [{}, 0, 0, 10]);
  add("rock_missing_expires", "claimOrbitalRock", [{ rockOwner: [0] }, 0, 0, 10]);
  add(
    "rock_nan_window",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 0, NaN],
    { kind: "engState" }
  );
  add(
    "rock_inf_window",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 0, Infinity],
    { kind: "engState" }
  );
  add(
    "rock_fresh_claim",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 0, 10],
    { kind: "engState" }
  );
  add(
    "rock_rival_unexpired",
    "claimOrbitalRock",
    ["$ENG_STATE", 2, 0, 11],
    { kind: "engState", patch: { rockOwner: [[0, 1]], rockClaimExpires: [[0, 12]] } }
  );
  add(
    "rock_rival_exact_expiry",
    "claimOrbitalRock",
    ["$ENG_STATE", 2, 0, 12],
    { kind: "engState", patch: { rockOwner: [[0, 1]], rockClaimExpires: [[0, 12]] } }
  );
  add(
    "rock_cap_3_rejected",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 3, 11],
    {
      kind: "engState",
      patch: {
        rockOwner: [[0, 1], [1, 1], [2, 1]],
        rockClaimExpires: [[0, 12], [1, 12], [2, 12]],
      },
    }
  );
  add(
    "rock_cap_3_renew_own",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 1, 11],
    {
      kind: "engState",
      patch: {
        rockOwner: [[0, 1], [1, 1], [2, 1]],
        rockClaimExpires: [[0, 12], [1, 12], [2, 12]],
      },
    }
  );
  add(
    "rock_cap_3_one_expires_allows_4th",
    "claimOrbitalRock",
    ["$ENG_STATE", 1, 3, 12],
    {
      kind: "engState",
      patch: {
        rockOwner: [[0, 1], [1, 1], [2, 1]],
        rockClaimExpires: [[0, 12], [1, 15], [2, 15]],
      },
    }
  );
  add(
    "rock_sweep_persists_on_reject",
    "claimOrbitalRock",
    ["$ENG_STATE", 2, 1, 12],
    {
      kind: "engState",
      patch: {
        rockOwner: [[0, 3], [1, 1]],
        rockClaimExpires: [[0, 12], [1, 20]],
      },
    }
  );
  add(
    "rock_window_wrap_65535",
    "claimOrbitalRock",
    ["$ENG_STATE", 17, -1, 65535],
    { kind: "engState" }
  );

  // --- 3.8 attemptMyceliaMigration ---
  add("mig_null_state", "attemptMyceliaMigration", [null, 0, [], 0.1, false]);
  add("mig_empty_state", "attemptMyceliaMigration", [{}, 0, [], 0.1, false]);
  add(
    "mig_overrun_exact_050",
    "attemptMyceliaMigration",
    ["$ENG_STATE", 0, [{ id: "b1", contested: false, hasConduit: true, massShare: 0.4 }], 0.5, false],
    { kind: "engState" }
  );
  add(
    "mig_overrun_nan",
    "attemptMyceliaMigration",
    ["$ENG_STATE", 0, [{ id: "b1", contested: false, hasConduit: true, massShare: 0.4 }], NaN, false],
    { kind: "engState" }
  );
  add(
    "mig_max_migrations_2",
    "attemptMyceliaMigration",
    ["$ENG_STATE", 0, [{ id: "b1", contested: false, hasConduit: true, massShare: 0.4 }], 0.1, false],
    { kind: "engState", patch: { myceliaMigrations: [[0, 2]] } }
  );
  add(
    "mig_bivouacs_not_array",
    "attemptMyceliaMigration",
    ["$ENG_STATE", 0, null, 0.1, false],
    { kind: "engState" }
  );
  add(
    "mig_bivouacs_empty",
    "attemptMyceliaMigration",
    ["$ENG_STATE", 0, [], 0.1, false],
    { kind: "engState" }
  );
  add(
    "mig_all_ineligible",
    "attemptMyceliaMigration",
    [
      "$ENG_STATE",
      0,
      [
        null,
        { id: "c1", contested: true, hasConduit: true, massShare: 0.5 },
        { id: "c2", contested: false, hasConduit: false, massShare: 0.5 },
        { id: "c3", contested: false, hasConduit: true, massShare: 0.1499 },
        { id: "c4", contested: false, hasConduit: true, massShare: NaN },
      ],
      0.2,
      false,
    ],
    { kind: "engState" }
  );
  add(
    "mig_first_success_best_and_tie",
    "attemptMyceliaMigration",
    [
      "$ENG_STATE",
      0,
      [
        { id: "b1", contested: false, hasConduit: true, massShare: 0.2 },
        { id: "b2", contested: false, hasConduit: true, massShare: 0.35 },
        { id: "b3", contested: false, hasConduit: true, massShare: 0.35 },
      ],
      0.4999,
      true,
    ],
    { kind: "engState" }
  );
  add(
    "mig_second_success_cap_frag",
    "attemptMyceliaMigration",
    [
      "$ENG_STATE",
      0,
      [{ id: "b4", contested: false, hasConduit: true, massShare: 0.15 }],
      0.0,
      0,
      0.2,
    ],
    { kind: "engState", patch: { myceliaMigrations: [[0, 1]], myceliaFrag: [[0, 0.12]] } }
  );
  add(
    "mig_invalid_fragStep_neg",
    "attemptMyceliaMigration",
    [
      "$ENG_STATE",
      -1,
      [{ id: "b5", contested: false, hasConduit: true, massShare: 0.25 }],
      0.1,
      "yes",
      -0.5,
    ],
    { kind: "engState" }
  );
  add(
    "mig_invalid_fragStep_nan",
    "attemptMyceliaMigration",
    [
      "$ENG_STATE",
      16,
      [{ id: "b6", contested: false, hasConduit: true, massShare: 0.25 }],
      0.1,
      false,
      NaN,
    ],
    { kind: "engState" }
  );

  // --- 3.9 formatMutatorSeed ---
  add("fmt_seed_basic", "formatMutatorSeed", [12345]);
  add("fmt_seed_dedup_filter", "formatMutatorSeed", [42, ["tidal", "ZEN", "tidal", "BOGUS"]]);
  add("fmt_seed_neg1", "formatMutatorSeed", [-1, ["arch"]]);
  add("fmt_seed_overflow", "formatMutatorSeed", [4294967296, ["BOMB"]]);
  add("fmt_seed_nan", "formatMutatorSeed", [NaN, ["PANTHEON", "SANDBOX"]]);
  add("fmt_seed_non_array_muts", "formatMutatorSeed", [7, "TIDAL"]);
  add("fmt_seed_null_entries", "formatMutatorSeed", [88, [null, undefined, "", 123, "zen"]]);
  add("fmt_seed_all_six", "formatMutatorSeed", [0, ["zen", "sandbox", "pantheon", "bomb", "arch", "tidal"]]);

  // --- 3.10 parseMutatorSeed ---
  add("parse_seed_null", "parseMutatorSeed", [null]);
  add("parse_seed_num", "parseMutatorSeed", [12345]);
  add("parse_seed_empty", "parseMutatorSeed", [""]);
  add("parse_seed_no_dash", "parseMutatorSeed", ["NMB"]);
  add("parse_seed_bad_prefix", "parseMutatorSeed", ["BAD-123"]);
  add("parse_seed_non_digit", "parseMutatorSeed", ["NMB-12a"]);
  add("parse_seed_neg_sign", "parseMutatorSeed", ["NMB--5"]);
  add("parse_seed_empty_seed", "parseMutatorSeed", ["NMB-"]);
  add("parse_seed_unsafe_int", "parseMutatorSeed", ["NMB-9007199254740992"]);
  add("parse_seed_wrap_uint32", "parseMutatorSeed", ["NMB-4294967296"]);
  add("parse_seed_valid_spaces_dedup", "parseMutatorSeed", ["  nmb-777-tidal-bomb-tidal "]);
  add("parse_seed_unknown_mut", "parseMutatorSeed", ["NMB-777-TIDAL-FAKE"]);
  add("parse_seed_trailing_dash", "parseMutatorSeed", ["NMB-777-"]);
  add("parse_seed_valid_plain", "parseMutatorSeed", ["NMB-0"]);
  add("parse_seed_all_six", "parseMutatorSeed", ["NMB-99-TIDAL-ARCH-BOMB-PANTHEON-SANDBOX-ZEN"]);

  // --- 3.11 createReplayRecorder ---
  add("rec_create_default", "createReplayRecorder", [99]);
  add("rec_create_muts", "createReplayRecorder", [99, ["TIDAL", "ZEN"]]);
  add("rec_create_neg_null", "createReplayRecorder", [-5, null]);
  add("rec_create_nan_str", "createReplayRecorder", [NaN, "TIDAL"]);
  add("rec_create_overflow", "createReplayRecorder", [4294967297, []]);

  // --- 3.12 recordReplayInput ---
  add("rec_inp_null", "recordReplayInput", [null, 1, 2, 3, 4]);
  add("rec_inp_no_array", "recordReplayInput", [{ inputs: "bad" }, 1, 2]);
  add(
    "rec_inp_float_truncate",
    "recordReplayInput",
    ["$RECORDER", 12.9, 3.7, 0.5, 0.25],
    { kind: "recorder", seed: 10 }
  );
  add(
    "rec_inp_defaults",
    "recordReplayInput",
    ["$RECORDER", 1, 2],
    { kind: "recorder", seed: 10 }
  );
  add(
    "rec_inp_int32_overflow_nan",
    "recordReplayInput",
    ["$RECORDER", 2147483648, NaN, "raw", null],
    { kind: "recorder", seed: 10 }
  );
  add(
    "rec_inp_cap_1999_ok",
    "recordReplayInput",
    ["$RECORDER", 2000, 1, 0, 0],
    { kind: "recorder", seed: 10, prefillCount: 1999 }
  );
  add(
    "rec_inp_cap_2000_reject",
    "recordReplayInput",
    ["$RECORDER", 2001, 1, 0, 0],
    { kind: "recorder", seed: 10, prefillCount: 2000 }
  );

  // --- 3.13 validateReplayPayload ---
  add("val_rep_null", "validateReplayPayload", [null]);
  add("val_rep_undef", "validateReplayPayload", [undefined]);
  add("val_rep_array", "validateReplayPayload", [[]]);
  add("val_rep_bad_json", "validateReplayPayload", ["{bad"]);
  add("val_rep_json_array", "validateReplayPayload", ["[]"]);
  add("val_rep_json_null", "validateReplayPayload", ["null"]);
  add("val_rep_str_too_large", "validateReplayPayload", [" ".repeat(25601)]);
  add("val_rep_version_mismatch_obj", "validateReplayPayload", [
    { m25Version: "old", seed: 10, inputs: [] },
  ]);
  add("val_rep_version_mismatch_json", "validateReplayPayload", [
    JSON.stringify({ m25Version: -1, seed: 10, inputs: [] }),
  ]);
  add(
    "val_rep_valid_json",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: true, seed: 10, mutators: ["TIDAL"], inputs: [[1, 2, 0, 0]] }
  );
  add(
    "val_rep_valid_obj",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: false, seed: 42, mutators: [], inputs: [] }
  );
  add(
    "val_rep_exact_25600_str",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: true, seed: 1, mutators: [], inputs: [], padStringLen: 25600 }
  );
  add(
    "val_rep_25601_str",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: true, seed: 1, mutators: [], inputs: [], padStringLen: 25601 }
  );
  add(
    "val_rep_obj_too_large",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: false, seed: 1, mutators: [], inputs: [], padObjChars: 25600 }
  );
  add(
    "val_rep_2000_inputs_ok",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: false, seed: 1, mutators: [], inputCount: 2000 }
  );
  add(
    "val_rep_2001_inputs_too_large",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: false, seed: 1, mutators: [], inputCount: 2001 }
  );
  add(
    "val_rep_malformed_seed_nan",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: false, seed: NaN, mutators: [], inputs: [] }
  );
  add(
    "val_rep_malformed_seed_str",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: true, seed: "10", mutators: [], inputs: [] }
  );
  add(
    "val_rep_malformed_inputs_obj",
    "validateReplayPayload",
    ["$REPLAY_PAYLOAD"],
    { kind: "replayPayload", useValidVersion: true, asJson: true, seed: 10, mutators: [], inputs: {} }
  );

  // --- 3.14 seedAbyssalThermalVents ---
  add("vents_null_engine", "seedAbyssalThermalVents", [null, 12]);
  add(
    "vents_missing_geo",
    "seedAbyssalThermalVents",
    ["$ENGINE", 12],
    { kind: "engine", omitGeo: true }
  );
  add(
    "vents_missing_ventMu",
    "seedAbyssalThermalVents",
    ["$ENGINE", 12],
    { kind: "engine", omitVentMu: true, geoMode: "ocean" }
  );
  add(
    "vents_missing_engines",
    "seedAbyssalThermalVents",
    ["$ENGINE", 12],
    { kind: "engine", omitEngines: true, geoMode: "ocean" }
  );
  add(
    "vents_dry_planet",
    "seedAbyssalThermalVents",
    ["$ENGINE", 12],
    { kind: "engine", geoMode: "dry", prefillVents: true }
  );
  add(
    "vents_boundary_neg015",
    "seedAbyssalThermalVents",
    ["$ENGINE", 12],
    { kind: "engine", geoMode: "boundary_neg015" }
  );
  add(
    "vents_below_neg015",
    "seedAbyssalThermalVents",
    ["$ENGINE", 5],
    { kind: "engine", geoMode: "below_neg015" }
  );
  add(
    "vents_ocean_default_12",
    "seedAbyssalThermalVents",
    ["$ENGINE"],
    { kind: "engine", geoMode: "ocean" }
  );
  add(
    "vents_ocean_cap_100_to_64",
    "seedAbyssalThermalVents",
    ["$ENGINE", 100],
    { kind: "engine", geoMode: "ocean" }
  );
  add(
    "vents_neg_clears",
    "seedAbyssalThermalVents",
    ["$ENGINE", -3],
    { kind: "engine", geoMode: "ocean", prefillVents: true }
  );
  add(
    "vents_nan_defaults_12",
    "seedAbyssalThermalVents",
    ["$ENGINE", NaN],
    { kind: "engine", geoMode: "ocean" }
  );
  add(
    "vents_small_geo_clamp",
    "seedAbyssalThermalVents",
    ["$ENGINE", 8],
    { kind: "engine", geoMode: "ocean", geoW: 32, geoH: 24 }
  );
  add(
    "vents_checker",
    "seedAbyssalThermalVents",
    ["$ENGINE", 20],
    { kind: "engine", geoMode: "checker" }
  );

  // --- 3.15 harvestAbyssalVent ---
  add("harv_null", "harvestAbyssalVent", [null, 0, 100]);
  add(
    "harv_missing_ventMu",
    "harvestAbyssalVent",
    ["$ENGINE", 0, 100],
    { kind: "engine", omitVentMu: true }
  );
  add(
    "harv_idx_neg1",
    "harvestAbyssalVent",
    ["$ENGINE", -1, 100],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_idx_64_oob",
    "harvestAbyssalVent",
    ["$ENGINE", 64, 100],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_idx_nan",
    "harvestAbyssalVent",
    ["$ENGINE", NaN, 100],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_want_nan",
    "harvestAbyssalVent",
    ["$ENGINE", 0, NaN],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_want_sub_1",
    "harvestAbyssalVent",
    ["$ENGINE", 0, 0.99],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_want_neg",
    "harvestAbyssalVent",
    ["$ENGINE", 0, -50],
    { kind: "engine", ventMuFill: 4000 }
  );
  add(
    "harv_float_truncate",
    "harvestAbyssalVent",
    ["$ENGINE", 1.9, 750.9],
    { kind: "engine", ventMuPatch: [[1, 4000]] }
  );
  add(
    "harv_exceeds_avail",
    "harvestAbyssalVent",
    ["$ENGINE", 63, 500],
    { kind: "engine", ventMuPatch: [[63, 200]] }
  );
  add(
    "harv_empty_vent",
    "harvestAbyssalVent",
    ["$ENGINE", 0, 500],
    { kind: "engine", ventMuPatch: [[0, 0]] }
  );

  // --- 3.16 resolveRegionalEcotype ---
  add("eco_all_true", "resolveRegionalEcotype", [6, true, true]);
  add("eco_depth4_cryo", "resolveRegionalEcotype", [4, true, false]);
  add("eco_depth399_cryo", "resolveRegionalEcotype", [3.99, true, false]);
  add("eco_none", "resolveRegionalEcotype", [0, false, false]);
  add("eco_nan_depth_cryo", "resolveRegionalEcotype", [NaN, true, false]);
  add("eco_inf_depth", "resolveRegionalEcotype", [Infinity, false, false]);
  add("eco_str_depth", "resolveRegionalEcotype", ["5", false, false]);
  add("eco_truthy_marine", "resolveRegionalEcotype", [NaN, 0, 1]);

  // --- 3.17 stepRogueSchismCheck ---
  add("schism_null", "stepRogueSchismCheck", [null, 0, 0.9, 0.4, true, 4]);
  add("schism_empty_obj", "stepRogueSchismCheck", [{}, 0, 0.9, 0.4, true, 4]);
  add(
    "schism_telegraph_start",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.8, 0.5, true, 4],
    { kind: "engState" }
  );
  add(
    "schism_reanchor_lambda_075",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.75, 0.5, true, 4],
    { kind: "engState", patch: { schismTimer: [[1, 300]] } }
  );
  add(
    "schism_reanchor_fidelity_065",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.65, true, 4],
    { kind: "engState", patch: { schismTimer: [[1, 300]] } }
  );
  add(
    "schism_reanchor_nan_lambda",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, NaN, 0.4, true, 4],
    { kind: "engState", patch: { schismTimer: [[1, 450]] } }
  );
  add(
    "schism_reanchor_inf_fidelity",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, Infinity, true, 4],
    { kind: "engState", patch: { schismTimer: [[1, 450]] } }
  );
  add(
    "schism_telegraph_598_to_599",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.7501, 0.6499, true, 4],
    { kind: "engState", patch: { schismTimer: [[1, 598]] } }
  );
  add(
    "schism_spawn_at_600",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.4, true, 5],
    { kind: "engState", patch: { schismTimer: [[1, 599]] } }
  );
  add(
    "schism_spawn_no_targetFac",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.4, true, 5],
    { kind: "engState", patch: { schismTimer: [[1, 599]] }, omitTargetFac: true }
  );
  add(
    "schism_aberration_no_anchor",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.4, false, 5],
    { kind: "engState", patch: { schismTimer: [[1, 599]] } }
  );
  add(
    "schism_aberration_hive_cap_precedence",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.4, false, 16],
    { kind: "engState", patch: { schismTimer: [[1, 599]] } }
  );
  add(
    "schism_aberration_nan_hives",
    "stepRogueSchismCheck",
    ["$ENG_STATE", 1, 0.9, 0.4, true, NaN],
    { kind: "engState", patch: { schismTimer: [[1, 600]] } }
  );
  add(
    "schism_spawn_neg_hives_mask",
    "stepRogueSchismCheck",
    ["$ENG_STATE", -1, 0.95, 0.1, true, -1],
    { kind: "engState", patch: { schismTimer: [[15, 599]] } }
  );

  // =========================================================================
  // 2. SEEDED RANDOMIZED CASES (220 cases across all 17 exported functions)
  // =========================================================================
  const rng = createPrng(0x20261211);

  for (let i = 0; i < 220; i++) {
    const id = `rand_${String(i).padStart(3, "0")}`;
    const bucket = i % 17;

    if (bucket === 0) {
      // initM25EnginesState
      const mf = pick(rng, [0, 1, 2, 4, 8, 12, 16, 24, 32, undefined]);
      add(id, "initM25EnginesState", mf === undefined ? [] : [mf]);
    } else if (bucket === 1) {
      // resetMycelialLeachWindow
      const mf = pick(rng, [4, 8, 16]);
      const patches = [];
      for (let k = 0; k < 5; k++) {
        patches.push([randInt(rng, 0, mf * 3 - 1), randInt(rng, -500, 5000)]);
      }
      add(id, "resetMycelialLeachWindow", ["$ENG_STATE"], {
        kind: "engState",
        maxFactions: mf,
        patch: { leachWindowUsed: patches },
      });
    } else if (bucket === 2) {
      // stepMycelialLeachBlock
      const fac = randInt(rng, -4, 24);
      const blockIdx = randInt(rng, -10, 210);
      const tierIdx = randInt(rng, -3, 6);
      const b = ((blockIdx % 192) + 192) % 192;
      const t = ((tierIdx % 3) + 3) % 3;
      const f = ((fac % 16) + 16) % 16;
      const off = b * 3 + t;
      const orig = randInt(rng, 0, 4000);
      const avail = randInt(rng, 0, Math.max(0, orig));
      const used = randInt(rng, 0, 2000);
      const matProbes = randFloat(rng, -1, 10);
      const dc = randFloat(rng, -0.2, 1.5);
      const mult = randFloat(rng, -0.5, 3.0);
      const dt = randFloat(rng, -0.1, 2.0);
      add(
        id,
        "stepMycelialLeachBlock",
        ["$ENGINE", fac, blockIdx, tierIdx, matProbes, dc, mult, dt],
        {
          kind: "engine",
          omitEngines: rng() < 0.15,
          traceMuPatch: [[off, avail]],
          trace0MuPatch: [[off, orig]],
          engPatch: { leachWindowUsed: [[f * 3 + t, used]] },
        }
      );
    } else if (bucket === 3) {
      // verifyPlanetMassLedger
      const rhsKeys = [
        "veins",
        "traceMu",
        "ventMu",
        "thermalMu",
        "inventories",
        "probeBodies",
        "structures",
        "wrecks",
        "burned",
        "exported",
      ];
      const ledger = {};
      let sum = 0;
      for (const k of rhsKeys) {
        if (rng() < 0.7) {
          const v = randInt(rng, 0, 5000);
          ledger[k] = v;
          sum += v;
        }
      }
      const rockIn = randInt(rng, 0, Math.max(0, sum));
      const skew = rng() < 0.5 ? 0 : randInt(rng, -100, 100);
      ledger.M0 = Math.max(0, sum - rockIn + skew);
      ledger.rockIn = rockIn;
      if (rng() < 0.2) {
        ledger[pick(rng, rhsKeys)] = pick(rng, [-1, 1.5, NaN, "10"]);
      }
      add(id, "verifyPlanetMassLedger", [ledger]);
    } else if (bucket === 4) {
      // launchEndospore
      const owner = randInt(rng, -4, 24);
      const caste = pick(rng, [0, 1, 2, 3, 4, 5]);
      const sx = randFloat(rng, -1, 1);
      const sy = randFloat(rng, -1, 1);
      const dx = randFloat(rng, -0.5, 0.5);
      const dy = randFloat(rng, -0.5, 0.5);
      const hostileDist = randFloat(rng, 0, 0.6);
      const inRelay = rng() < 0.2;
      const cap = pick(rng, [0, 1, 4, 12, 20, NaN]);
      const pre = randInt(rng, 0, 14);
      add(
        id,
        "launchEndospore",
        ["$ENG_STATE", owner, caste, sx, sy, sx + dx, sy + dy, hostileDist, inRelay, cap],
        {
          kind: "engState",
          fillSpores: pre > 0 ? { count: pre, state: pick(rng, [1, 2]), owner: owner & 15, caste: 0 } : undefined,
        }
      );
    } else if (bucket === 5) {
      // stepEndospores
      const spState = [];
      const spT = [];
      const spTx = [];
      const spTy = [];
      const n = randInt(rng, 1, 12);
      for (let k = 0; k < n; k++) {
        const idx = randInt(rng, 0, 255);
        spState.push([idx, pick(rng, [0, 1, 1, 2])]);
        spT.push([idx, pick(rng, [0, 1, 2, 5, 100])]);
        spTx.push([idx, randFloat(rng, -1, 1)]);
        spTy.push([idx, randFloat(rng, -1, 1)]);
      }
      add(id, "stepEndospores", ["$ENG_STATE"], {
        kind: "engState",
        patch: { spState, spT, spTx, spTy },
      });
    } else if (bucket === 6) {
      // claimOrbitalRock
      const rockOwner = [];
      const rockClaimExpires = [];
      const win = pick(rng, [0, 10, 15, 65534, 65535, randInt(rng, 0, 200)]);
      for (let r = 0; r < 8; r++) {
        if (rng() < 0.6) {
          rockOwner.push([r, randInt(rng, 0, 4)]);
          rockClaimExpires.push([r, (win + randInt(rng, -2, 4)) & 65535]);
        }
      }
      add(
        id,
        "claimOrbitalRock",
        ["$ENG_STATE", randInt(rng, -2, 20), randInt(rng, -2, 12), win],
        { kind: "engState", patch: { rockOwner, rockClaimExpires } }
      );
    } else if (bucket === 7) {
      // attemptMyceliaMigration
      const fac = randInt(rng, -2, 20);
      const f = fac & 15;
      const migs = randInt(rng, 0, 3);
      const frag = randFloat(rng, 0, 0.24);
      const bvCount = randInt(rng, 0, 5);
      const bvs = [];
      for (let k = 0; k < bvCount; k++) {
        bvs.push({
          id: `bv_${i}_${k}`,
          contested: rng() < 0.3,
          hasConduit: rng() < 0.75,
          massShare: rng() < 0.1 ? NaN : randFloat(rng, 0.05, 0.6),
        });
      }
      const overrun = randFloat(rng, 0, 0.8);
      const lockdown = rng() < 0.5;
      const fragStep = pick(rng, [0.12, 0.08, 0.2, 0, -0.1, NaN]);
      add(
        id,
        "attemptMyceliaMigration",
        ["$ENG_STATE", fac, bvs, overrun, lockdown, fragStep],
        {
          kind: "engState",
          patch: { myceliaMigrations: [[f, migs]], myceliaFrag: [[f, frag]] },
        }
      );
    } else if (bucket === 8) {
      // formatMutatorSeed
      const seed = randInt(rng, -100000, 5000000000);
      const mutCount = randInt(rng, 0, 6);
      const muts = [];
      for (let k = 0; k < mutCount; k++) {
        const tok = rng() < 0.75 ? pick(rng, VALID_MUTATORS) : pick(rng, INVALID_MUTATORS);
        muts.push(rng() < 0.5 ? tok.toLowerCase() : tok);
      }
      add(id, "formatMutatorSeed", [seed, muts]);
    } else if (bucket === 9) {
      // parseMutatorSeed
      const mode = randInt(rng, 0, 4);
      let s;
      if (mode === 0) {
        const seed = randInt(rng, 0, 9999999);
        const m1 = pick(rng, VALID_MUTATORS);
        const m2 = pick(rng, VALID_MUTATORS).toLowerCase();
        s = `  nmb-${seed}-${m1}-${m2} `;
      } else if (mode === 1) {
        s = `NMB-${randInt(rng, 0, 99999)}-${pick(rng, INVALID_MUTATORS)}`;
      } else if (mode === 2) {
        s = `NMB-${randInt(rng, 0, 99999)}`;
      } else if (mode === 3) {
        s = `${pick(rng, ["XYZ", "NMB", ""])}-${pick(rng, ["abc", "-1", "1.2", ""])}`;
      } else {
        s = `NMB-${randInt(rng, 0, 50000)}-${pick(rng, VALID_MUTATORS)}-${pick(rng, VALID_MUTATORS)}`;
      }
      add(id, "parseMutatorSeed", [s]);
    } else if (bucket === 10) {
      // createReplayRecorder
      const seed = randInt(rng, -500, 5000000000);
      const muts = rng() < 0.2 ? null : [pick(rng, VALID_MUTATORS), pick(rng, VALID_MUTATORS)];
      add(id, "createReplayRecorder", [seed, muts]);
    } else if (bucket === 11) {
      // recordReplayInput
      const prefill = pick(rng, [0, 1, 50, 1999, 2000]);
      const tick = randFloat(rng, -100, 100000);
      const typeCode = randFloat(rng, -10, 50);
      const a = pick(rng, [0, 1, -0.5, "tag", null]);
      const b = pick(rng, [0, 42, 0.75, undefined]);
      add(id, "recordReplayInput", ["$RECORDER", tick, typeCode, a, b], {
        kind: "recorder",
        seed: randInt(rng, 0, 99999),
        prefillCount: prefill,
      });
    } else if (bucket === 12) {
      // validateReplayPayload
      const validVer = rng() < 0.75;
      const asJson = rng() < 0.5;
      const seed = rng() < 0.85 ? randInt(rng, 0, 999999) : pick(rng, ["bad", null, NaN]);
      const inpCount = pick(rng, [0, 3, 25, 2001]);
      add(id, "validateReplayPayload", ["$REPLAY_PAYLOAD"], {
        kind: "replayPayload",
        useValidVersion: validVer,
        versionOverride: validVer ? undefined : pick(rng, ["v0", 0, null]),
        asJson,
        seed,
        mutators: [pick(rng, VALID_MUTATORS)],
        inputCount: inpCount,
      });
    } else if (bucket === 13) {
      // seedAbyssalThermalVents
      const maxVents = pick(rng, [-2, 0, 1, 5, 12, 32, 64, 80, NaN]);
      const geoMode = pick(rng, ["dry", "ocean", "checker", "seeded", "boundary_neg015"]);
      add(id, "seedAbyssalThermalVents", ["$ENGINE", maxVents], {
        kind: "engine",
        geoMode,
        geoW: pick(rng, [256, 128, 32]),
        geoH: pick(rng, [192, 96, 24]),
        geoSeed: randInt(rng, 1, 999999),
      });
    } else if (bucket === 14) {
      // harvestAbyssalVent
      const idx = randInt(rng, -2, 66);
      const avail = randInt(rng, 0, 4000);
      const want = randFloat(rng, -50, 4500);
      add(id, "harvestAbyssalVent", ["$ENGINE", idx, want], {
        kind: "engine",
        ventMuPatch: idx >= 0 && idx < 64 ? [[idx, avail]] : [],
      });
    } else if (bucket === 15) {
      // resolveRegionalEcotype
      const depth = pick(rng, [-1, 0, 3.9, 4, 4.1, 10, NaN, Infinity, "4"]);
      const cryo = pick(rng, [false, true, 0, 1, "", "y"]);
      const marine = pick(rng, [false, true, 0, 1, null]);
      add(id, "resolveRegionalEcotype", [depth, cryo, marine]);
    } else {
      // stepRogueSchismCheck
      const fac = randInt(rng, -2, 20);
      const f = fac & 15;
      const timer = pick(rng, [0, 1, 250, 598, 599, 600]);
      const lam = pick(rng, [0.5, 0.75, 0.76, 0.95, NaN]);
      const fid = pick(rng, [0.2, 0.64, 0.65, 0.9, NaN]);
      const anchor = rng() < 0.6;
      const hives = pick(rng, [-1, 0, 5, 15, 16, 20, NaN]);
      add(
        id,
        "stepRogueSchismCheck",
        ["$ENG_STATE", fac, lam, fid, anchor, hives],
        { kind: "engState", patch: { schismTimer: [[f, timer]] } }
      );
    }
  }

  return cases;
}
