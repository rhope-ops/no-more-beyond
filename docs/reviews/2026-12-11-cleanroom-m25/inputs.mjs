/**
 * Cleanroom deterministic test input generator for `src/sim/m25.js`.
 *
 * Inputs ONLY — zero expected outputs.
 * Derived strictly from `docs/reviews/2026-12-11-cleanroom-m25/spec.md`.
 * All sample data is invented; zero personal data.
 *
 * Harness contract for each case `{ id, fn, args, setup }`:
 * - If `setup === null`: call `mod[fn](...args)`.
 * - If `setup` is an object: construct a fresh `engine` object:
 *   - `engine.config = setup.config ?? {}`
 *   - If `setup.hasM25 !== false`:
 *       `engine.m25 = mod.initM25State(setup.seed ?? 1, engine.config)`
 *     else:
 *       `engine.m25 = null`
 *   - If `setup.statePatch && engine.m25`:
 *       Apply each key of `setup.statePatch` to `engine.m25`:
 *       - `flowPatch`: shallow-copy keys onto `engine.m25.flow`
 *       - `traceMu` / `trace0Mu` / `rockMassMu` / `ventMu` / `thermalMu`: copy values into existing Int32Array
 *       - any other key: assign directly onto `engine.m25`
 *   - If `"nodes" in setup`: `engine.nodes = setup.nodes`
 *   - If `"orbitalNodes" in setup`: `engine.orbitalNodes = setup.orbitalNodes`
 *   - If `"geoGrid" in setup`: `engine._geoGrid = setup.geoGrid`
 *   - If `"geoW" in setup`: `engine._geoW = setup.geoW`
 *   - If `"geoH" in setup`: `engine._geoH = setup.geoH`
 *   - If `"bridges" in setup`: `engine.bridges = setup.bridges`
 *   - If `Array.isArray(setup.preSteps)`:
 *       For each `{ fn: pFn, args: pArgs, setTick }` of `setup.preSteps`:
 *         if `setTick !== undefined && engine.m25`: `engine.m25.tick = setTick`
 *         call `mod[pFn](engine, ...(pArgs ?? []))`
 *   - Finally, call `mod[fn](engine, ...args)`.
 */

function createRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeConstantGeo(w, h, val) {
  const g = new Float32Array(w * h);
  g.fill(val);
  return g;
}

function makeStripedGeo(w, h, fn) {
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      g[y * w + x] = fn(x, y, w, h);
    }
  }
  return g;
}

function makeRandomGeo(rng, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) {
    // Spread across ocean (-0.4), ford (-0.05..-0.02), land (0..0.52), mountain (0.52..0.9)
    g[i] = -0.4 + rng() * 1.3;
  }
  return g;
}

function makeArrayOf(len, fn) {
  const arr = new Array(len);
  for (let i = 0; i < len; i++) arr[i] = fn(i);
  return arr;
}

export function generateInputs() {
  const cases = [];
  const rng = createRng(0x51A7BEEF);

  const add = (id, fn, args, setup = null) => {
    cases.push({ id, fn, args, setup });
  };

  // =========================================================================
  // 1. worldToFlowCell(wx, wy) — boundary, wrap, clamp, NaN/Inf edge cases
  // =========================================================================
  const wtfCases = [
    ["wtf_origin", 0, 0],
    ["wtf_min_corner", -1.0, -0.85],
    ["wtf_max_corner", 1.0, 0.85],
    ["wtf_min_x_max_y", -1.0, 0.85],
    ["wtf_max_x_min_y", 1.0, -0.85],
    ["wtf_just_below_max_x", 0.9999, -0.85],
    ["wtf_just_above_min_x", -0.9999, 0.8499],
    ["wtf_wrap_neg_1_5", -1.5, 2.0],
    ["wtf_wrap_neg_2", -2.0, 0.0],
    ["wtf_wrap_neg_3", -3.0, -0.5],
    ["wtf_wrap_pos_2", 2.0, 0.5],
    ["wtf_wrap_pos_3_25", 3.25, 0.0],
    ["wtf_wrap_large_neg", -101.75, -10.0],
    ["wtf_wrap_large_pos", 102.125, 10.0],
    ["wtf_clamp_y_under", 0.0, -0.850001],
    ["wtf_clamp_y_over", 0.0, 0.850001],
    ["wtf_clamp_y_huge_neg", 0.25, -1e6],
    ["wtf_clamp_y_huge_pos", -0.25, 1e6],
    ["wtf_cell_boundary_x", -1.0 + 1 / 32, -0.85 + 1.7 / 48],
    ["wtf_neg_zero", -0, -0],
    ["wtf_nan_x", NaN, 0],
    ["wtf_nan_y", 0, NaN],
    ["wtf_nan_both", NaN, NaN],
    ["wtf_inf_pos_x", Infinity, 0],
    ["wtf_inf_neg_x", -Infinity, 0],
    ["wtf_inf_pos_y", 0, Infinity],
    ["wtf_inf_neg_y", 0, -Infinity],
    ["wtf_eps_below_1", 1.0 - Number.EPSILON, 0.85 - Number.EPSILON],
    ["wtf_eps_above_neg1", -1.0 + Number.EPSILON, -0.85 + Number.EPSILON],
    ["wtf_undef_args", undefined, undefined],
  ];
  for (const [id, wx, wy] of wtfCases) {
    add(id, "worldToFlowCell", [wx, wy], null);
  }

  // =========================================================================
  // 2. initM25State(seed, config) — default, flags, hostile seeds/configs
  // =========================================================================
  add("init_default_omitted_cfg", "initM25State", [42], null);
  add("init_empty_cfg", "initM25State", [0, {}], null);
  add("init_m25_true", "initM25State", [101, { m25: true }], null);
  add("init_m25_false", "initM25State", [102, { m25: false }], null);
  add("init_m25_truthy_num", "initM25State", [103, { m25: 1 }], null);
  add("init_m25_falsy_num", "initM25State", [104, { m25: 0 }], null);
  add("init_m25_truthy_str", "initM25State", [105, { m25: "on" }], null);
  add("init_m25_falsy_str", "initM25State", [106, { m25: "" }], null);
  add("init_cfg_null", "initM25State", [107, null], null);
  add("init_cfg_undef", "initM25State", [108, undefined], null);
  add("init_seed_nan", "initM25State", [NaN, { m25: true }], null);
  add("init_seed_neg", "initM25State", [-99999, { m25: false }], null);

  // =========================================================================
  // 3. initM25MassLedgers(engine, force) — carving, tiers, orbitals, flags
  // =========================================================================
  add("ledger_no_m25", "initM25MassLedgers", [false], {
    hasM25: false,
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
  });
  add("ledger_empty_arrays", "initM25MassLedgers", [false], {
    nodes: [],
    orbitalNodes: [],
  });
  add("ledger_missing_arrays", "initM25MassLedgers", [false], {
    nodes: null,
    orbitalNodes: undefined,
  });
  add("ledger_spec_example", "initM25MassLedgers", [false], {
    nodes: [
      { x: 0, y: 0, tier: 2, amount: 100 },
      { x: 0, y: 0, tier: 1, amount: 50 },
      { x: -1, y: -0.85, tier: 4, amount: 20 },
    ],
    orbitalNodes: [{ tier: 3, amount: 5.5556 }],
  });
  add("ledger_all_tiers_and_invalid", "initM25MassLedgers", [false], {
    nodes: [
      null,
      undefined,
      { x: 0.1, y: 0.1, tier: -1, amount: 50 },
      { x: 0.1, y: 0.1, tier: 0, amount: 50 },
      { x: 0.1, y: 0.1, tier: 1, amount: 50 },
      { x: 0.1, y: 0.1, tier: 2, amount: 50 },
      { x: 0.1, y: 0.1, tier: 3, amount: 50 },
      { x: 0.1, y: 0.1, tier: 4, amount: 50 },
      { x: 0.1, y: 0.1, tier: 5, amount: 50 },
      { x: 0.1, y: 0.1, tier: 99, amount: 50 },
    ],
    orbitalNodes: [],
  });
  add("ledger_tiny_and_zero_amounts", "initM25MassLedgers", [false], {
    nodes: [
      { x: 0, y: 0, tier: 2, amount: 0 },
      { x: 0, y: 0, tier: 2, amount: -10 },
      { x: 0, y: 0, tier: 2, amount: 0.0099 }, // floor(0.0099 * 0.1 * 1000) = 0 -> skip
      { x: 0, y: 0, tier: 2, amount: 0.01 },   // floor(0.01 * 0.1 * 1000) = 1 -> carve
      { x: 0, y: 0, tier: 3, amount: 0.0124 }, // floor = 0 -> skip
      { x: 0, y: 0, tier: 3, amount: 0.0125 }, // floor = 1 -> carve
      { x: 0, y: 0, tier: 4, amount: 0.0199 }, // floor = 0 -> skip
      { x: 0, y: 0, tier: 4, amount: 0.02 },   // floor = 1 -> carve
    ],
    orbitalNodes: [],
  });
  add("ledger_same_block_accumulation", "initM25MassLedgers", [false], {
    nodes: [
      { x: 0.01, y: 0.01, tier: 2, amount: 10 },
      { x: 0.02, y: 0.02, tier: 2, amount: 25.5 },
      { x: -1.99, y: 0.01, tier: 2, amount: 14.5 }, // wraps to same x block
      { x: 0.01, y: 0.01, tier: 3, amount: 30 },
    ],
    orbitalNodes: [],
  });
  add("ledger_wrap_clamp_extremes", "initM25MassLedgers", [false], {
    nodes: [
      { x: -3.5, y: -5.0, tier: 2, amount: 40 },
      { x: 3.5, y: 5.0, tier: 3, amount: 40 },
      { x: 1.0, y: 0.85, tier: 4, amount: 40 },
      { x: -1.0, y: -0.85, tier: 2, amount: 40 },
    ],
    orbitalNodes: [],
  });
  add("ledger_orbitals_over_8_and_tiers", "initM25MassLedgers", [false], {
    nodes: [],
    orbitalNodes: [
      { tier: undefined, amount: 1.2345 }, // default tier 2 -> tIdx 0
      { tier: 0, amount: 2.5 },            // falsy -> default tier 2 -> tIdx 0
      { tier: 1, amount: 3.0004 },         // clamps to 0
      { tier: 2, amount: 4.0005 },         // round
      { tier: 3, amount: 0 },              // skip
      null,                                // skip
      { tier: 4, amount: -5 },             // skip
      { tier: 7, amount: 9.876 },          // clamps to 2
      { tier: 3, amount: 999 },            // index 8 -> ignored
      { tier: 4, amount: 888 },            // index 9 -> ignored
    ],
  });
  add("ledger_idempotent_no_force", "initM25MassLedgers", [false], {
    statePatch: { traceCarved: true, rockDiscretized: true },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 3, amount: 10 }],
  });
  add("ledger_force_recarve", "initM25MassLedgers", [true], {
    statePatch: { traceCarved: true, rockDiscretized: true },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 3, amount: 10 }],
  });
  add("ledger_partial_only_rocks", "initM25MassLedgers", [false], {
    statePatch: { traceCarved: true, rockDiscretized: false },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 4, amount: 12.345 }],
  });
  add("ledger_partial_only_trace", "initM25MassLedgers", [false], {
    statePatch: { traceCarved: false, rockDiscretized: true },
    nodes: [{ x: 0, y: 0, tier: 3, amount: 100 }],
    orbitalNodes: [{ tier: 4, amount: 12.345 }],
  });

  // =========================================================================
  // 4. buildM25Passability(engine) — thresholds, ford, bridges, rebuilds
  // =========================================================================
  add("pass_no_m25", "buildM25Passability", [], {
    hasM25: false,
    geoGrid: makeConstantGeo(64, 48, 0.1),
    geoW: 64,
    geoH: 48,
  });
  add("pass_no_geogrid", "buildM25Passability", [], {
    geoGrid: null,
  });
  add("pass_all_land_default_dim", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("pass_all_ocean", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, -0.3),
    geoW: 256,
    geoH: 192,
  });
  add("pass_all_mountain", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, 0.75),
    geoW: 256,
    geoH: 192,
  });
  add("pass_ford_band_both_bits", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, -0.035),
    geoW: 256,
    geoH: 192,
  });
  add("pass_exact_thresholds", "buildM25Passability", [], {
    geoGrid: makeStripedGeo(256, 192, (x) => {
      const band = Math.floor(x / 4) % 8;
      if (band === 0) return -0.0501; // marine only
      if (band === 1) return -0.05;   // ground + marine
      if (band === 2) return -0.0201; // ground + marine
      if (band === 3) return -0.02;   // ground only (strict < -0.02)
      if (band === 4) return 0.0;     // ground only
      if (band === 5) return 0.52;    // ground only (inclusive <= 0.52)
      if (band === 6) return 0.5201;  // impassable
      return NaN;                     // impassable
    }),
    geoW: 256,
    geoH: 192,
  });
  add("pass_small_custom_geo_clamp", "buildM25Passability", [], {
    geoGrid: makeStripedGeo(32, 24, (x, y) => ((x + y) % 2 === 0 ? 0.1 : -0.2)),
    geoW: 32,
    geoH: 24,
  });
  add("pass_bridges_on_ocean_and_mountain", "buildM25Passability", [], {
    geoGrid: makeStripedGeo(256, 192, (x) => (x < 128 ? -0.5 : 0.9)),
    geoW: 256,
    geoH: 192,
    bridges: [
      null,
      undefined,
      { x: 0, y: 0 },
      { x: -0.5, y: 0.25 },
      { x: 0.5, y: -0.25 },
      { x: -2.5, y: 2.0 },
      {}, // missing x,y -> defaults to (0,0)
    ],
  });
  add("pass_second_call_unchanged_no_bridges", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
    geoW: 256,
    geoH: 192,
    bridges: [],
    preSteps: [{ fn: "buildM25Passability", args: [] }],
  });
  add("pass_second_call_with_bridges_still_changed", "buildM25Passability", [], {
    geoGrid: makeConstantGeo(256, 192, -0.5),
    geoW: 256,
    geoH: 192,
    bridges: [{ x: 0, y: 0 }],
    preSteps: [{ fn: "buildM25Passability", args: [] }],
  });

  // =========================================================================
  // 5. markAllM25FlowDirty(engine)
  // =========================================================================
  add("dirty_no_m25", "markAllM25FlowDirty", [], { hasM25: false });
  add("dirty_no_flow", "markAllM25FlowDirty", [], {
    statePatch: { flow: null },
  });
  add("dirty_empty_slots", "markAllM25FlowDirty", [], {});
  add("dirty_mixed_ready_and_dirty_slots", "markAllM25FlowDirty", [], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["core_alpha", 0, 0, false, 0] },
      { fn: "requestM25FlowGoal", args: ["lru_beta", 0.5, 0.2, false, -1] },
      { fn: "stepM25FlowField", args: [4000] },
      { fn: "stepM25FlowField", args: [10] },
    ],
  });

  // =========================================================================
  // 6. requestM25FlowGoal(engine, goalKey, wx, wy, marine, coreSlot)
  // =========================================================================
  add("req_no_m25", "requestM25FlowGoal", ["g0", 0, 0, false, -1], {
    hasM25: false,
  });
  add("req_auto_builds_passability", "requestM25FlowGoal", ["g_auto", 0, 0, false, -1], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("req_core_slot_0", "requestM25FlowGoal", ["core0", 0, 0, false, 0], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("req_core_slot_15", "requestM25FlowGoal", ["core15", -0.5, 0.5, true, 15], {
    geoGrid: makeConstantGeo(256, 192, -0.3),
  });
  add("req_core_slot_16_falls_to_lru", "requestM25FlowGoal", ["not_core", 0, 0, false, 16], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("req_core_slot_neg5_falls_to_lru", "requestM25FlowGoal", ["neg_core", 0, 0, false, -5], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("req_core_slot_evicts_old_key", "requestM25FlowGoal", ["core_new", 0.2, 0.2, false, 3], {
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["core_old", 0, 0, false, 3], setTick: 5 },
    ],
    statePatch: { tick: 12 },
  });
  add("req_existing_unchanged_preserves_ready", "requestM25FlowGoal", ["same_g", 0, 0, false, -1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["same_g", 0, 0, false, -1], setTick: 1 },
      { fn: "stepM25FlowField", args: [4000], setTick: 2 },
    ],
    statePatch: { tick: 99 },
  });
  add("req_existing_moved_marks_dirty", "requestM25FlowGoal", ["move_g", 0.5, 0.5, false, -1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["move_g", 0, 0, false, -1], setTick: 1 },
      { fn: "stepM25FlowField", args: [4000], setTick: 2 },
    ],
  });
  add("req_existing_flipped_marine_marks_dirty", "requestM25FlowGoal", ["flip_g", 0, 0, true, -1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, -0.03),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["flip_g", 0, 0, false, -1], setTick: 1 },
      { fn: "stepM25FlowField", args: [4000], setTick: 2 },
    ],
  });

  // LRU eviction: fill all 48 LRU slots (16..63), make slot 20 oldest
  {
    const pre = [];
    for (let i = 0; i < 48; i++) {
      const t = i === 4 ? 1 : 100 + i; // slot 16+4=20 has tick 1
      pre.push({
        fn: "requestM25FlowGoal",
        args: [`lru_${i}`, -0.9 + (i % 16) * 0.1, -0.7 + Math.floor(i / 16) * 0.4, false, -1],
        setTick: t,
      });
    }
    add("req_lru_evicts_oldest", "requestM25FlowGoal", ["lru_newcomer", 0, 0, false, -1], {
      geoGrid: makeConstantGeo(256, 192, 0.1),
      preSteps: pre,
    });
  }

  // LRU eviction tie-breaking: all 48 slots have tick 50 -> lowest index 16 evicted
  {
    const pre = [];
    for (let i = 0; i < 48; i++) {
      pre.push({
        fn: "requestM25FlowGoal",
        args: [`tie_${i}`, 0, 0, false, -1],
        setTick: 50,
      });
    }
    add("req_lru_tie_breaks_lowest_index", "requestM25FlowGoal", ["tie_new", 0.25, 0.25, false, -1], {
      geoGrid: makeConstantGeo(256, 192, 0.1),
      preSteps: pre,
    });
  }

  // =========================================================================
  // 7. stepM25FlowField(engine, budget) — BFS, wrap, no-vwrap, marine, rr
  // =========================================================================
  add("step_no_m25", "stepM25FlowField", [256], { hasM25: false });
  add("step_disabled_noop", "stepM25FlowField", [256], {
    config: { m25: false },
    statePatch: { enabled: false },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_dis", 0, 0, false, 0] }],
  });
  add("step_no_dirty_slots", "stepM25FlowField", [256], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("step_budget_zero", "stepM25FlowField", [0], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_b0", 0, 0, false, 0] }],
  });
  add("step_budget_negative", "stepM25FlowField", [-50], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_bn", 0, 0, false, 0] }],
  });
  add("step_budget_one_8neighbors", "stepM25FlowField", [1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_center", 0, 0, false, 0] }],
  });
  add("step_default_budget_256", "stepM25FlowField", [], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_def", 0, 0, false, 0] }],
  });
  add("step_complete_grid", "stepM25FlowField", [4000], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_full", 0, 0, false, 0] }],
  });
  add("step_horizontal_wrap_west_edge", "stepM25FlowField", [1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_west", -1.0, 0, false, 0] }],
  });
  add("step_horizontal_wrap_east_edge", "stepM25FlowField", [1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_east", 0.9999, 0, false, 0] }],
  });
  add("step_vertical_no_wrap_top", "stepM25FlowField", [1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_top", 0, -0.85, false, 0] }],
  });
  add("step_vertical_no_wrap_bottom", "stepM25FlowField", [1], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_bot", 0, 0.85, false, 0] }],
  });
  add("step_marine_goal_blocks_land", "stepM25FlowField", [200], {
    config: { m25: true },
    geoGrid: makeStripedGeo(256, 192, (x) => (x < 128 ? -0.3 : 0.2)),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_sea", -0.5, 0, true, 0] }],
  });
  add("step_ground_crosses_bridge_over_ocean", "stepM25FlowField", [200], {
    config: { m25: true },
    geoGrid: makeStripedGeo(256, 192, (x) => (x >= 120 && x < 136 ? -0.4 : 0.1)),
    bridges: [
      { x: -0.05, y: 0 },
      { x: -0.02, y: 0 },
      { x: 0.01, y: 0 },
      { x: 0.04, y: 0 },
    ],
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_br", -0.2, 0, false, 0] }],
  });
  add("step_unpassable_goal_cell_seeds_zero", "stepM25FlowField", [10], {
    config: { m25: true },
    geoGrid: makeStripedGeo(256, 192, (x, y) => (x >= 128 && x < 132 && y >= 96 && y < 100 ? 0.9 : 0.1)),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["g_mtn", 0, 0, false, 0] }],
  });
  add("step_at_most_one_slot_and_rr_advance", "stepM25FlowField", [5000], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["s_a", -0.5, 0, false, 2] },
      { fn: "requestM25FlowGoal", args: ["s_b", 0.5, 0, false, 5] },
    ],
  });
  add("step_rr_cursor_wraparound", "stepM25FlowField", [50], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    statePatch: { flowPatch: { rrCursor: 62 } },
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["wrap_0", 0, 0, false, 0] },
      { fn: "requestM25FlowGoal", args: ["wrap_63", 0.5, 0.5, false, 63] },
    ],
  });
  add("step_resume_partial_bfs", "stepM25FlowField", [32], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["res_0", 0, 0, false, 0] },
      { fn: "stepM25FlowField", args: [16] },
    ],
  });
  add("step_auto_builds_passability", "stepM25FlowField", [10], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [{ fn: "requestM25FlowGoal", args: ["auto_p", 0, 0, false, 0] }],
    statePatch: { flowPatch: { passBuilt: false } },
  });

  // =========================================================================
  // 8. sampleM25Flow(engine, goalKey, wx, wy, out)
  // =========================================================================
  add("samp_no_m25", "sampleM25Flow", ["g0", 0, 0, { dx: 9, dy: 9, dist: 9 }], {
    hasM25: false,
  });
  add("samp_no_flow", "sampleM25Flow", ["g0", 0, 0, { dx: 9, dy: 9, dist: 9 }], {
    statePatch: { flow: null },
  });
  add("samp_unknown_key", "sampleM25Flow", ["missing_key", 0, 0, { dx: 7, dy: 7, dist: 7 }], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
  });
  add("samp_at_goal_cell", "sampleM25Flow", ["g_s", 0, 0, { dx: 5, dy: 5, dist: 5 }], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["g_s", 0, 0, false, 0], setTick: 1 },
      { fn: "stepM25FlowField", args: [10], setTick: 2 },
    ],
    statePatch: { tick: 77 },
  });
  add("samp_west_neighbor_cardinal", "sampleM25Flow", ["g_s", -2 / 64, 0, { dx: 0, dy: 0, dist: 0 }], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["g_s", 0, 0, false, 0] },
      { fn: "stepM25FlowField", args: [1] },
    ],
  });
  add("samp_nw_neighbor_diagonal", "sampleM25Flow", ["g_s", -2 / 64, -1.7 / 48, { dx: 0, dy: 0, dist: 0 }], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["g_s", 0, 0, false, 0] },
      { fn: "stepM25FlowField", args: [1] },
    ],
  });
  add("samp_unreachable_island", "sampleM25Flow", ["g_iso", 0.75, 0, { dx: 3, dy: 3, dist: 3 }], {
    config: { m25: true },
    geoGrid: makeStripedGeo(256, 192, (x) => (x >= 120 && x < 140 ? 0.9 : 0.1)),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["g_iso", -0.5, 0, false, 0] },
      { fn: "stepM25FlowField", args: [4000] },
    ],
  });
  add("samp_wrapped_and_nan_coords", "sampleM25Flow", ["g_s", NaN, NaN, { dx: 1, dy: 1, dist: 1 }], {
    config: { m25: true },
    geoGrid: makeConstantGeo(256, 192, 0.1),
    preSteps: [
      { fn: "requestM25FlowGoal", args: ["g_s", -1.0, -0.85, false, 0] },
      { fn: "stepM25FlowField", args: [50] },
    ],
  });

  // =========================================================================
  // 9. serializeM25(engine)
  // =========================================================================
  add("ser_no_m25", "serializeM25", [], { hasM25: false });
  add("ser_fresh_state", "serializeM25", [], { config: { m25: true } });
  add("ser_populated_ledgers", "serializeM25", [], {
    config: { m25: true },
    nodes: [
      { x: 0, y: 0, tier: 2, amount: 80 },
      { x: -0.5, y: 0.4, tier: 4, amount: 15 },
    ],
    orbitalNodes: [{ tier: 3, amount: 7.25 }],
    statePatch: {
      tick: 1234,
      focalChargeQ: 450,
      presence: { active: true },
      coop: { mode: "solo" },
    },
    preSteps: [{ fn: "initM25MassLedgers", args: [false] }],
  });
  add("ser_clamp_and_truncate_edges", "serializeM25", [], {
    statePatch: {
      enabled: 1,
      tick: 2147483648, // 32-bit | 0 -> -2147483648
      focalChargeQ: 9999,
      traceCarved: "yes",
      rockDiscretized: 0,
    },
  });
  add("ser_nan_and_neg_focal_tick", "serializeM25", [], {
    statePatch: {
      enabled: false,
      tick: NaN,
      focalChargeQ: -50,
    },
  });
  add("ser_nonfinite_focal", "serializeM25", [], {
    statePatch: {
      tick: 42.9,
      focalChargeQ: Infinity,
    },
  });

  // =========================================================================
  // 10. restoreM25(engine, rawM25) — E54 hostile saves & pre-M2.5 migration
  // =========================================================================
  add("rest_no_m25", "restoreM25", [{ enabled: true }], { hasM25: false });
  add("rest_null_enabled_migrates", "restoreM25", [null], {
    config: { m25: true },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 50 }],
    orbitalNodes: [{ tier: 3, amount: 4 }],
    statePatch: { tick: 55, focalChargeQ: 12, traceCarved: true, rockDiscretized: true },
  });
  add("rest_null_disabled_no_carve", "restoreM25", [null], {
    config: { m25: false },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 50 }],
    orbitalNodes: [{ tier: 3, amount: 4 }],
    statePatch: { enabled: false, tick: 55, focalChargeQ: 12 },
  });
  add("rest_undef_migrates", "restoreM25", [undefined], {
    config: { m25: true },
    nodes: [{ x: 0.2, y: -0.2, tier: 3, amount: 25 }],
  });
  add("rest_array_payload_migrates", "restoreM25", [[1, 2, 3]], {
    config: { m25: true },
    nodes: [{ x: 0, y: 0, tier: 4, amount: 30 }],
  });
  add("rest_string_payload_migrates", "restoreM25", ["corrupt-json"], {
    config: { m25: true },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 10 }],
  });
  add("rest_number_payload_migrates", "restoreM25", [12345], {
    config: { m25: false },
    statePatch: { enabled: false },
  });
  add("rest_valid_full_payload", "restoreM25", [{
    m25Version: 1,
    enabled: true,
    tick: 500,
    focalChargeQ: 420,
    traceCarved: true,
    rockDiscretized: true,
    traceMu: makeArrayOf(576, (i) => i * 10),
    trace0Mu: makeArrayOf(576, (i) => i * 12),
    rockMassMu: makeArrayOf(24, (i) => i * 100),
  }], { config: { m25: false } });
  add("rest_hostile_e54_clamps_and_invariant", "restoreM25", [{
    enabled: true,
    tick: -99,
    focalChargeQ: 9999,
    traceCarved: true,
    rockDiscretized: true,
    traceMu: makeArrayOf(576, (i) => {
      if (i % 7 === 0) return -500;
      if (i % 7 === 1) return 2e12;
      if (i % 7 === 2) return NaN;
      if (i % 7 === 3) return Infinity;
      if (i % 7 === 4) return "999";
      if (i % 7 === 5) return 123.9;
      return 5000;
    }),
    trace0Mu: makeArrayOf(576, (i) => (i % 2 === 0 ? 10 : -5)), // smaller than traceMu -> must raise
    rockMassMu: makeArrayOf(24, (i) => {
      if (i % 5 === 0) return -1;
      if (i % 5 === 1) return 1073741824;
      if (i % 5 === 2) return NaN;
      if (i % 5 === 3) return -Infinity;
      return 77.7;
    }),
  }], { config: { m25: false } });
  add("rest_hostile_tick_upper_bound", "restoreM25", [{
    enabled: true,
    tick: 1073741824,
    focalChargeQ: -0.9,
    traceCarved: false,
    rockDiscretized: false,
  }], {
    nodes: [{ x: 0, y: 0, tier: 2, amount: 20 }],
    orbitalNodes: [{ tier: 2, amount: 5 }],
  });
  add("rest_hostile_nan_and_short_arrays", "restoreM25", [{
    enabled: true,
    focalChargeQ: NaN,
    tick: "bad",
    traceMu: [1, 2, 3],
    trace0Mu: [1, 2, 3],
    rockMassMu: [1, 2],
    traceCarved: true,
    rockDiscretized: true,
  }], {
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 3, amount: 8 }],
  });
  add("rest_typed_array_rejected_by_isArray", "restoreM25", [{
    enabled: true,
    tick: 10,
    focalChargeQ: 300,
    traceMu: new Int32Array(576),
    trace0Mu: new Int32Array(576),
    rockMassMu: new Int32Array(24),
    traceCarved: true,
    rockDiscretized: true,
  }], {
    nodes: [{ x: 0, y: 0, tier: 2, amount: 50 }],
    orbitalNodes: [{ tier: 2, amount: 3 }],
  });
  add("rest_partial_trace_only_carves_rocks", "restoreM25", [{
    enabled: true,
    tick: 25,
    focalChargeQ: 250,
    traceMu: makeArrayOf(576, () => 7),
    trace0Mu: makeArrayOf(576, () => 10),
    traceCarved: true,
    rockMassMu: null,
    rockDiscretized: true,
  }], {
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 4, amount: 6.5 }],
  });
  add("rest_enabled_from_engine_config", "restoreM25", [{
    enabled: false,
    tick: 8,
    focalChargeQ: 600,
    traceCarved: false,
    rockDiscretized: false,
  }], {
    config: { m25: true },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 10 }],
  });
  add("rest_disabled_skips_post_carve", "restoreM25", [{
    enabled: false,
    tick: 8,
    focalChargeQ: 100,
    traceCarved: false,
    rockDiscretized: false,
  }], {
    config: { m25: false },
    statePatch: { enabled: false },
    nodes: [{ x: 0, y: 0, tier: 2, amount: 100 }],
    orbitalNodes: [{ tier: 2, amount: 10 }],
  });
  add("rest_trace0_missing_keeps_existing", "restoreM25", [{
    enabled: true,
    tick: 12,
    focalChargeQ: 300,
    traceMu: makeArrayOf(576, (i) => (i === 0 ? 50 : 0)),
    traceCarved: true,
    rockMassMu: makeArrayOf(24, () => 0),
    rockDiscretized: true,
  }], {
    config: { m25: true },
  });

  // =========================================================================
  // 11. Seeded Randomized Cases (>= 150 cases across all 10 functions)
  // =========================================================================

  // 11a. 30 randomized worldToFlowCell cases
  for (let i = 0; i < 30; i++) {
    const wx = -6 + rng() * 12;
    const wy = -2 + rng() * 4;
    add(`rand_wtf_${i}`, "worldToFlowCell", [wx, wy], null);
  }

  // 11b. 10 randomized initM25State cases
  for (let i = 0; i < 10; i++) {
    const seed = Math.floor(rng() * 1e9) - 5e8;
    const cfg = i % 3 === 0 ? undefined : { m25: rng() > 0.5 };
    add(`rand_init_${i}`, "initM25State", cfg === undefined ? [seed] : [seed, cfg], null);
  }

  // 11c. 20 randomized initM25MassLedgers cases
  for (let i = 0; i < 20; i++) {
    const nNodes = Math.floor(rng() * 12);
    const nodes = [];
    for (let j = 0; j < nNodes; j++) {
      nodes.push({
        x: -2.5 + rng() * 5,
        y: -1.2 + rng() * 2.4,
        tier: Math.floor(rng() * 6),
        amount: rng() < 0.15 ? -rng() * 5 : rng() * 200,
      });
    }
    const nOrbs = Math.floor(rng() * 11);
    const orbitalNodes = [];
    for (let j = 0; j < nOrbs; j++) {
      orbitalNodes.push({
        tier: Math.floor(rng() * 6),
        amount: rng() < 0.15 ? 0 : rng() * 50,
      });
    }
    const force = rng() > 0.5;
    add(`rand_ledger_${i}`, "initM25MassLedgers", [force], {
      statePatch: {
        traceCarved: rng() > 0.7,
        rockDiscretized: rng() > 0.7,
      },
      nodes,
      orbitalNodes,
    });
  }

  // 11d. 15 randomized buildM25Passability cases
  for (let i = 0; i < 15; i++) {
    const dims = [[64, 48], [128, 96], [256, 192]][i % 3];
    const geoGrid = makeRandomGeo(rng, dims[0], dims[1]);
    const nBr = Math.floor(rng() * 8);
    const bridges = [];
    for (let b = 0; b < nBr; b++) {
      bridges.push({ x: -1.5 + rng() * 3, y: -1.0 + rng() * 2 });
    }
    add(`rand_pass_${i}`, "buildM25Passability", [], {
      geoGrid,
      geoW: dims[0],
      geoH: dims[1],
      bridges,
    });
  }

  // 11e. 10 randomized markAllM25FlowDirty cases
  for (let i = 0; i < 10; i++) {
    const geoGrid = makeRandomGeo(rng, 64, 48);
    const pre = [];
    const nGoals = 1 + Math.floor(rng() * 5);
    for (let g = 0; g < nGoals; g++) {
      pre.push({
        fn: "requestM25FlowGoal",
        args: [`rg_${i}_${g}`, -1 + rng() * 2, -0.85 + rng() * 1.7, rng() > 0.5, g < 2 ? g : -1],
        setTick: g + 1,
      });
    }
    pre.push({ fn: "stepM25FlowField", args: [Math.floor(rng() * 300)] });
    add(`rand_dirty_${i}`, "markAllM25FlowDirty", [], {
      config: { m25: true },
      geoGrid,
      geoW: 64,
      geoH: 48,
      preSteps: pre,
    });
  }

  // 11f. 20 randomized requestM25FlowGoal cases
  for (let i = 0; i < 20; i++) {
    const geoGrid = makeRandomGeo(rng, 64, 48);
    const pre = [];
    const nPre = Math.floor(rng() * 6);
    for (let g = 0; g < nPre; g++) {
      pre.push({
        fn: "requestM25FlowGoal",
        args: [`k_${g % 4}`, -1 + rng() * 2, -0.85 + rng() * 1.7, rng() > 0.5, rng() > 0.6 ? Math.floor(rng() * 18) - 1 : -1],
        setTick: Math.floor(rng() * 50),
      });
    }
    add(
      `rand_req_${i}`,
      "requestM25FlowGoal",
      [
        `k_${Math.floor(rng() * 6)}`,
        -2 + rng() * 4,
        -1.2 + rng() * 2.4,
        rng() > 0.5,
        rng() > 0.5 ? Math.floor(rng() * 20) - 2 : -1,
      ],
      {
        config: { m25: true },
        geoGrid,
        geoW: 64,
        geoH: 48,
        preSteps: pre,
        statePatch: { tick: Math.floor(rng() * 100) },
      }
    );
  }

  // 11g. 20 randomized stepM25FlowField cases
  for (let i = 0; i < 20; i++) {
    const geoGrid = makeRandomGeo(rng, 64, 48);
    const pre = [];
    const nGoals = 1 + Math.floor(rng() * 4);
    for (let g = 0; g < nGoals; g++) {
      pre.push({
        fn: "requestM25FlowGoal",
        args: [`sg_${g}`, -1 + rng() * 2, -0.85 + rng() * 1.7, rng() > 0.5, rng() > 0.5 ? Math.floor(rng() * 16) : -1],
      });
    }
    const budget = Math.floor(rng() * 600) - 10;
    add(`rand_step_${i}`, "stepM25FlowField", [budget], {
      config: { m25: true },
      geoGrid,
      geoW: 64,
      geoH: 48,
      statePatch: { flowPatch: { rrCursor: Math.floor(rng() * 64) } },
      preSteps: pre,
    });
  }

  // 11h. 20 randomized sampleM25Flow cases
  for (let i = 0; i < 20; i++) {
    const geoGrid = makeRandomGeo(rng, 64, 48);
    const goalKey = `samp_${i}`;
    const marine = rng() > 0.5;
    const pre = [
      {
        fn: "requestM25FlowGoal",
        args: [goalKey, -1 + rng() * 2, -0.85 + rng() * 1.7, marine, i % 16],
        setTick: 1,
      },
      { fn: "stepM25FlowField", args: [1 + Math.floor(rng() * 500)] },
    ];
    add(
      `rand_samp_${i}`,
      "sampleM25Flow",
      [
        rng() > 0.15 ? goalKey : "nonexistent_goal",
        -1.5 + rng() * 3,
        -1.0 + rng() * 2,
        { dx: -99, dy: -99, dist: -99 },
      ],
      {
        config: { m25: true },
        geoGrid,
        geoW: 64,
        geoH: 48,
        preSteps: pre,
        statePatch: { tick: 10 + i },
      }
    );
  }

  // 11i. 10 randomized serializeM25 cases
  for (let i = 0; i < 10; i++) {
    const traceMu = makeArrayOf(576, () => Math.floor(rng() * 10000));
    const trace0Mu = makeArrayOf(576, (k) => traceMu[k] + Math.floor(rng() * 5000));
    const rockMassMu = makeArrayOf(24, () => Math.floor(rng() * 50000));
    add(`rand_ser_${i}`, "serializeM25", [], {
      statePatch: {
        enabled: rng() > 0.3,
        tick: (rng() - 0.2) * 1e6,
        focalChargeQ: -100 + rng() * 900,
        traceCarved: rng() > 0.5,
        rockDiscretized: rng() > 0.5,
        traceMu,
        trace0Mu,
        rockMassMu,
      },
    });
  }

  // 11j. 20 randomized restoreM25 cases (mix of valid + hostile E54 payloads)
  for (let i = 0; i < 20; i++) {
    const hostileVal = () => {
      const r = rng();
      if (r < 0.12) return -Math.floor(rng() * 1000);
      if (r < 0.22) return NaN;
      if (r < 0.28) return Infinity;
      if (r < 0.34) return -Infinity;
      if (r < 0.40) return "str";
      if (r < 0.46) return 2e11;
      return rng() * 50000;
    };
    const badLen = rng() < 0.25;
    const raw =
      i % 5 === 0
        ? null
        : {
            enabled: rng() > 0.4,
            tick: rng() < 0.2 ? hostileVal() : Math.floor(rng() * 1e5),
            focalChargeQ: rng() < 0.3 ? hostileVal() : Math.floor(rng() * 700) - 50,
            traceCarved: rng() > 0.3,
            rockDiscretized: rng() > 0.3,
            traceMu: makeArrayOf(badLen ? 500 : 576, hostileVal),
            trace0Mu: makeArrayOf(badLen ? 500 : 576, hostileVal),
            rockMassMu: makeArrayOf(badLen ? 10 : 24, hostileVal),
          };
    add(`rand_rest_${i}`, "restoreM25", [raw], {
      config: { m25: rng() > 0.5 },
      nodes: [
        { x: -1 + rng() * 2, y: -0.85 + rng() * 1.7, tier: 2 + Math.floor(rng() * 3), amount: 10 + rng() * 90 },
      ],
      orbitalNodes: [{ tier: 2 + Math.floor(rng() * 3), amount: 1 + rng() * 20 }],
    });
  }

  return cases;
}
