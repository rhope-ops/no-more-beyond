/**
 * Cleanroom differential test inputs for `src/sim/m25_presence.js`.
 *
 * INPUTS ONLY — contains NO expected outputs.
 * Deterministic: `generateInputs()` uses a fixed-seed PRNG (Mulberry32) and
 * invented sample data only.
 *
 * Each returned item has shape:
 *   { id: string, fn: string, args: any[], setup: object | null }
 *
 * Setup descriptor conventions (when `setup !== null`):
 *   - `setup.kind === 'presence'`: harness allocates `pr = mod.initM25PresenceState(setup.maxProbes ?? 64)`,
 *     applies `setup.patch` to `pr`, and substitutes `'__PRESENCE__'` in `args` with `pr`.
 *   - `setup.kind === 'engine'`: harness allocates `pr = mod.initM25PresenceState(setup.maxProbes ?? 64)`,
 *     applies `setup.patch` to `pr`, constructs an `engine` object:
 *       {
 *         m25: { presence: pr, traceMu: ... },
 *         _geoGrid: ...,
 *         _geoW: setup.geoW,
 *         _geoH: setup.geoH,
 *         integrationShock: setup.integrationShock,
 *         weather: setup.weather,
 *       }
 *     (optionally running `setup.preCalls`), and substitutes `'__ENGINE__'` in `args` with `engine`.
 *   - `setup.patch`: plain object mapping `pr` field names to either:
 *       - scalar value (for `lastU`, `lastA`, `lastLambda`, `quarryInit`)
 *       - array of `[index, value]` pairs for typed arrays
 *       - `{ fill: value, entries?: [[index, value], ...] }` for typed arrays
 *   - `setup.geoGrid`: `null` (omitted), or `{ length, fill, entries?: [[index, value], ...] }` -> `Float32Array`
 *   - `setup.traceMu`: `null` (omitted), or `{ length, fill, entries?: [[index, value], ...] }` -> `Float32Array`
 *   - `setup.preCalls`: optional array of `{ fn, args }` executed on `mod` before the target call
 *     (with `'__ENGINE__'` / `'__PRESENCE__'` substituted identically).
 */

function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function randFloat(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

function packLocal(id, gen, transfers) {
  return ((id & 15) | ((gen & 3) << 4) | ((transfers & 3) << 6)) & 255;
}

export function generateInputs() {
  const rng = makeRng(0x20261211);
  const cases = [];
  let seq = 0;

  function add(fn, args, setup = null, tag = '') {
    seq += 1;
    const suffix = tag ? `_${tag}` : '';
    cases.push({
      id: `m25p_${String(seq).padStart(4, '0')}_${fn}${suffix}`,
      fn,
      args,
      setup,
    });
  }

  // ---------------------------------------------------------------------------
  // 1. initM25PresenceState(maxProbes = 65535)
  // ---------------------------------------------------------------------------
  add('initM25PresenceState', [], null, 'default');
  add('initM25PresenceState', [undefined], null, 'undefined');
  add('initM25PresenceState', [0], null, 'zero');
  add('initM25PresenceState', [1], null, 'one');
  add('initM25PresenceState', [16], null, 'small16');
  add('initM25PresenceState', [1024], null, 'spec1024');
  add('initM25PresenceState', [65535], null, 'max65535');
  add('initM25PresenceState', [65536], null, 'over65536');
  for (let i = 0; i < 6; i++) {
    add('initM25PresenceState', [randInt(rng, 2, 4096)], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 2. packPlasmid(id, gen, transfers)
  // ---------------------------------------------------------------------------
  const packEdge = [
    [[0, 0, 0], 'zeros'],
    [[15, 3, 3], 'max_fields'],
    [[5, 2, 1], 'spec_mid'],
    [[18, 5, 4], 'spec_wrap'],
    [[1, 0, 0], 'id_lsb'],
    [[0, 1, 0], 'gen_lsb'],
    [[0, 0, 1], 'tr_lsb'],
    [[8, 0, 0], 'del_min'],
    [[11, 3, 2], 'del_max'],
    [[12, 0, 0], 'phage_min'],
    [[16, 4, 4], 'exact_overflow'],
    [[255, 255, 255], 'byte_max'],
    [[0x7fffffff, 0x7fffffff, 0x7fffffff], 'int32_max'],
    [[1e12, 1e12, 1e12], 'large_float'],
    [[-1, -1, -1], 'neg_ones'],
    [[-16, -4, -4], 'neg_pow2'],
    [[-5, 2, -1], 'mixed_neg'],
    [[3.9, 1.7, 2.9], 'floats'],
    [[NaN, NaN, NaN], 'nan'],
    [[Infinity, -Infinity, 0], 'inf'],
    [[null, undefined, false], 'nullish'],
  ];
  for (const [args, tag] of packEdge) {
    add('packPlasmid', args, null, tag);
  }
  for (let i = 0; i < 16; i++) {
    const id = i < 8 ? randInt(rng, 0, 15) : randInt(rng, -50, 100);
    const gen = i < 8 ? randInt(rng, 0, 3) : randInt(rng, -10, 20);
    const tr = i < 8 ? randInt(rng, 0, 3) : randInt(rng, -10, 20);
    add('packPlasmid', [id, gen, tr], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 3. unpackPlasmid(b)
  // ---------------------------------------------------------------------------
  const unpackEdge = [
    [[0], 'zero'],
    [[1], 'one'],
    [[15], 'id_max'],
    [[16], 'gen_one'],
    [[48], 'gen_max'],
    [[64], 'tr_one'],
    [[101], 'spec_101'],
    [[192], 'tr_max'],
    [[255], 'byte_max'],
    [[256], 'overflow_256'],
    [[257], 'overflow_257'],
    [[511], 'overflow_511'],
    [[65535], 'uint16_max'],
    [[0xffffffff], 'uint32_max'],
    [[1e12], 'large_float'],
    [[-1], 'neg1'],
    [[-16], 'neg16'],
    [[-256], 'neg256'],
    [[101.9], 'float'],
    [[NaN], 'nan'],
    [[Infinity], 'pos_inf'],
    [[-Infinity], 'neg_inf'],
    [[null], 'null'],
    [[undefined], 'undefined'],
  ];
  for (const [args, tag] of unpackEdge) {
    add('unpackPlasmid', args, null, tag);
  }
  for (let i = 0; i < 14; i++) {
    const b = i < 8 ? randInt(rng, 0, 255) : randInt(rng, -1000, 10000);
    add('unpackPlasmid', [b], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 4. getQuarryRimAngle(probeIdx)
  // ---------------------------------------------------------------------------
  const rimEdge = [
    [[0], 'zero'],
    [[1], 'one'],
    [[2], 'two'],
    [[65534], 'probe_65534'],
    [[65535], 'probe_65535'],
    [[65536], 'probe_65536'],
    [[2147483647], 'int32_max'],
    [[2147483648], 'int32_min_unsigned'],
    [[-2147483648], 'int32_min'],
    [[-1], 'neg1'],
    [[-2], 'neg2'],
    [[4294967295], 'uint32_max'],
    [[4294967296], 'uint32_wrap'],
    [[1.9], 'float'],
    [[NaN], 'nan'],
    [[Infinity], 'pos_inf'],
    [[-Infinity], 'neg_inf'],
    [[null], 'null'],
    [[undefined], 'undefined'],
  ];
  for (const [args, tag] of rimEdge) {
    add('getQuarryRimAngle', args, null, tag);
  }
  for (let i = 0; i < 14; i++) {
    const idx = i < 8 ? randInt(rng, 0, 65535) : randInt(rng, -100000, 1000000);
    add('getQuarryRimAngle', [idx], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 5. canContactHarvest(dist, quarryDepth = 0)
  // ---------------------------------------------------------------------------
  const harvestEdge = [
    [[0.0045], 'default_exact'],
    [[0.004500001], 'default_just_over'],
    [[0], 'default_zero'],
    [[0.0045, 0], 'd0_exact'],
    [[0.0046, 0], 'd0_over'],
    [[0.00475, 1], 'd1_exact'],
    [[0.00476, 1], 'd1_over'],
    [[0.0060, 6], 'd6_exact'],
    [[0.0060001, 6], 'd6_over'],
    [[0.00825, 15], 'd15_exact'],
    [[0.0082501, 15], 'd15_over'],
    [[0.00825, 16], 'd16_clamped_exact'],
    [[0.00825, 20], 'd20_clamped_exact'],
    [[0.00826, 20], 'd20_clamped_over'],
    [[-0.01, 0], 'neg_dist'],
    [[0.0045, -3], 'neg_depth_in'],
    [[0.0046, -3], 'neg_depth_out'],
    [[-1, -10], 'both_neg'],
    [[NaN, 0], 'nan_dist'],
    [[0.001, NaN], 'nan_depth'],
    [[Infinity, 15], 'inf_dist'],
    [[-Infinity, 0], 'ninf_dist'],
    [[0.0045, Infinity], 'inf_depth'],
    [[0.0045, -Infinity], 'ninf_depth'],
    [[0.0045, undefined], 'undef_depth'],
  ];
  for (const [args, tag] of harvestEdge) {
    add('canContactHarvest', args, null, tag);
  }
  for (let i = 0; i < 16; i++) {
    const dist = randFloat(rng, -0.002, 0.012);
    const depth = randInt(rng, -5, 25);
    add('canContactHarvest', [dist, depth], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 6. excavateQuarryCell(engine, wx, wy, deltaDepth = 1)
  // ---------------------------------------------------------------------------
  add('excavateQuarryCell', [{}, 0, 0, 1], null, 'guard_no_m25');
  add('excavateQuarryCell', [{ m25: null }, 0, 0, 1], null, 'guard_null_m25');
  add('excavateQuarryCell', [{ m25: {} }, 0, 0, 1], null, 'guard_no_presence');
  add('excavateQuarryCell', [{ m25: { presence: null } }, 0, 0, 1], null, 'guard_null_presence');

  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.05 } },
    'default_delta_land'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 3],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.05 } },
    'depth3_no_cover'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 4],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.05 } },
    'depth4_cover_boundary'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 5],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.05 } },
    'spec_depth5_land'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0.25, -0.25, 15],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.02 } },
    'sea_level_floor_clamp'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0.1, 0.1, 10],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: -0.02 } },
    'exact_sea_level_base'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0.1, 0.1, 10],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: -0.05 } },
    'underwater_no_geo_write'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, -5],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.08 },
      preCalls: [{ fn: 'excavateQuarryCell', args: ['__ENGINE__', 0, 0, 6] }],
    },
    'neg_delta_monotone'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 100],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.2 } },
    'overflow_delta_clamp15'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 5],
    { kind: 'engine', geoGrid: null },
    'no_geo_grid'
  );
  // Deep strata trace extraction tests
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 7],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.1 },
      traceMu: { length: 16 * 12 * 3, fill: 500 },
    },
    'depth7_no_trace'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, 8],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.1 },
      traceMu: { length: 16 * 12 * 3, fill: 500 },
    },
    'depth8_trace_cap150'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', -0.95, -0.80, 8],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.1 },
      traceMu: { length: 16 * 12 * 3, fill: 0, entries: [[0, 100], [1, 300], [2, 400]] },
    },
    'depth8_trace_slot0_partial'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', -0.95, -0.80, 0],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.1 },
      traceMu: { length: 16 * 12 * 3, fill: 0, entries: [[0, 100], [1, 300], [2, 400]] },
      preCalls: [{ fn: 'excavateQuarryCell', args: ['__ENGINE__', -0.95, -0.80, 8] }],
    },
    'depth8_zero_delta_second_call_slot1'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', -0.95, -0.80, 15],
    {
      kind: 'engine',
      geoW: 256,
      geoH: 192,
      geoGrid: { length: 256 * 192, fill: 0.1 },
      traceMu: { length: 16 * 12 * 3, fill: 0, entries: [[0, 0], [1, 0], [2, 500]] },
    },
    'depth15_slot2_never_debited'
  );
  // Coordinate wrap & clamp boundaries
  add(
    'excavateQuarryCell',
    ['__ENGINE__', -1.0, -0.85, 2],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.1 } },
    'coord_min_corner'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 1.0, 0.85, 2],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.1 } },
    'coord_max_corner_wrap'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 3.5, 2.5, 4],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.1 } },
    'coord_pos_oob'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', -3.5, -2.5, 4],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.1 } },
    'coord_neg_oob'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0.5, 0.5, 2.9],
    { kind: 'engine', geoW: 128, geoH: 96, geoGrid: { length: 128 * 96, fill: 0.15 } },
    'custom_geo_dims_float_delta'
  );
  add(
    'excavateQuarryCell',
    ['__ENGINE__', 0, 0, NaN],
    { kind: 'engine', geoW: 256, geoH: 192, geoGrid: { length: 256 * 192, fill: 0.1 } },
    'nan_delta'
  );
  for (let i = 0; i < 16; i++) {
    const wx = randFloat(rng, -2.5, 2.5);
    const wy = randFloat(rng, -1.2, 1.2);
    const d = randInt(rng, -3, 18);
    const baseH = randFloat(rng, -0.06, 0.25);
    const hasTrace = i % 2 === 0;
    add(
      'excavateQuarryCell',
      ['__ENGINE__', wx, wy, d],
      {
        kind: 'engine',
        geoW: 256,
        geoH: 192,
        geoGrid: { length: 256 * 192, fill: baseH },
        traceMu: hasTrace ? { length: 16 * 12 * 3, fill: randInt(rng, 0, 400) } : null,
      },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 7. rebuildDoctrineDistanceField(engine, faction, emitters)
  // ---------------------------------------------------------------------------
  add('rebuildDoctrineDistanceField', [{ m25: null }, 0, [{ x: 0, y: 0 }]], null, 'guard_null_m25');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 0, null], { kind: 'engine' }, 'guard_null_emitters');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 0, []], { kind: 'engine' }, 'guard_empty_emitters');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 0, [{ x: 0, y: 0 }]], { kind: 'engine' }, 'center_f0');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 1, [{ x: -1.0, y: 0 }]], { kind: 'engine' }, 'seam_f1');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 15, [{ x: 0.99, y: 0.84 }]], { kind: 'engine' }, 'corner_f15');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', 16, [{ x: 0.2, y: -0.3 }]], { kind: 'engine' }, 'faction_wrap16');
  add('rebuildDoctrineDistanceField', ['__ENGINE__', -1, [{ x: -0.2, y: 0.3 }]], { kind: 'engine' }, 'faction_neg1');
  add(
    'rebuildDoctrineDistanceField',
    ['__ENGINE__', 3, [{ x: -0.9, y: 0 }, { x: 0.9, y: 0 }]],
    { kind: 'engine' },
    'two_seam_emitters'
  );
  add(
    'rebuildDoctrineDistanceField',
    ['__ENGINE__', 5, [{ x: -0.8, y: -0.7 }, { x: 0.8, y: -0.7 }, { x: -0.8, y: 0.7 }, { x: 0.8, y: 0.7 }]],
    { kind: 'engine' },
    'four_corners'
  );
  for (let i = 0; i < 10; i++) {
    const f = randInt(rng, -4, 31);
    const nEmit = randInt(rng, 1, 5);
    const emitters = [];
    for (let j = 0; j < nEmit; j++) {
      emitters.push({ x: randFloat(rng, -1.0, 1.0), y: randFloat(rng, -0.85, 0.85) });
    }
    add('rebuildDoctrineDistanceField', ['__ENGINE__', f, emitters], { kind: 'engine' }, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 8. emitDoctrineWave(engine, faction, docCell, curTick)
  // ---------------------------------------------------------------------------
  add('emitDoctrineWave', [{ m25: null }, 0, 4, 100], null, 'guard_null_m25');
  add('emitDoctrineWave', [{ m25: {} }, 0, 4, 100], null, 'guard_no_presence');
  add('emitDoctrineWave', ['__ENGINE__', 0, 7, 100], { kind: 'engine' }, 'fresh_emit');
  add('emitDoctrineWave', ['__ENGINE__', 0, -5, 100], { kind: 'engine' }, 'doc_clamp_low');
  add('emitDoctrineWave', ['__ENGINE__', 0, 0, 100], { kind: 'engine' }, 'doc_zero');
  add('emitDoctrineWave', ['__ENGINE__', 0, 8, 100], { kind: 'engine' }, 'doc_eight');
  add('emitDoctrineWave', ['__ENGINE__', 0, 99, 100], { kind: 'engine' }, 'doc_clamp_high');
  add('emitDoctrineWave', ['__ENGINE__', 0, 3.9, 100], { kind: 'engine' }, 'doc_float');
  add('emitDoctrineWave', ['__ENGINE__', 0, NaN, 100], { kind: 'engine' }, 'doc_nan');
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 2, 120],
    {
      kind: 'engine',
      preCalls: [{ fn: 'emitDoctrineWave', args: ['__ENGINE__', 0, 7, 100] }],
    },
    'lockout_pending'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 7, 130],
    {
      kind: 'engine',
      preCalls: [
        { fn: 'emitDoctrineWave', args: ['__ENGINE__', 0, 7, 100] },
        { fn: 'emitDoctrineWave', args: ['__ENGINE__', 0, 2, 120] },
      ],
    },
    'lockout_cancel'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 5, 180],
    {
      kind: 'engine',
      preCalls: [{ fn: 'emitDoctrineWave', args: ['__ENGINE__', 0, 7, 100] }],
    },
    'lockout_exact_boundary'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 1, 200],
    { kind: 'engine', integrationShock: 10 },
    'f0_shock_no_storm'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 1, 1, 200],
    { kind: 'engine', integrationShock: 10 },
    'f1_ignores_shock'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 1, 200],
    { kind: 'engine', weather: { solarStormTimer: 5 } },
    'storm_no_shock'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 1, 200],
    { kind: 'engine', integrationShock: 10, weather: { solarStormTimer: 5 } },
    'f0_shock_and_storm'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 1, 200],
    { kind: 'engine', weather: { solarStormTimer: 0 } },
    'storm_timer_zero'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 6, 500],
    {
      kind: 'engine',
      patch: { wvHead: [[0, 3]], wvCount: [[0, 4]] },
    },
    'ring_wrap_around'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 16, 3, 250],
    { kind: 'engine', integrationShock: 5 },
    'faction16_masks_to_f0_shock'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 2, 0],
    { kind: 'engine' },
    'tick_zero'
  );
  add(
    'emitDoctrineWave',
    ['__ENGINE__', 0, 2, 0xfffffffe],
    { kind: 'engine' },
    'tick_uint32_overflow'
  );
  for (let i = 0; i < 14; i++) {
    const f = randInt(rng, -2, 20);
    const doc = randInt(rng, -2, 12);
    const tick = randInt(rng, 0, 5000);
    const shock = rng() < 0.4 ? randInt(rng, 1, 50) : 0;
    const storm = rng() < 0.4 ? randInt(rng, 1, 50) : 0;
    const lockout = rng() < 0.5 ? tick + randInt(rng, -40, 80) : 0;
    add(
      'emitDoctrineWave',
      ['__ENGINE__', f, doc, tick],
      {
        kind: 'engine',
        integrationShock: shock,
        weather: { solarStormTimer: storm },
        patch: {
          docLockout: [[f & 15, Math.max(0, lockout)]],
          docBase: [[f & 15, randInt(rng, 0, 8)]],
        },
      },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 9. getEffectiveDoctrineAtCell(engine, faction, cellIdx, curTick)
  // ---------------------------------------------------------------------------
  add('getEffectiveDoctrineAtCell', [{ m25: null }, 0, 0, 100], null, 'guard_null_m25');
  add('getEffectiveDoctrineAtCell', [{ m25: {} }, 0, 0, 100], null, 'guard_no_presence');
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 10, 100],
    { kind: 'engine', patch: { docBase: [[0, 6]] } },
    'no_waves_returns_base'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 5, 100],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 4]],
        docQ: [[5, 0]],
        wvCount: [[0, 1]],
        wvEmit: [[0, 100]],
        wvDoc: [[0, 2]],
        wvT: [[0, 65]],
      },
    },
    'q0_arrives_immediately'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 5, 99],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 4]],
        docQ: [[5, 0]],
        wvCount: [[0, 1]],
        wvEmit: [[0, 100]],
        wvDoc: [[0, 2]],
        wvT: [[0, 65]],
      },
    },
    'q0_before_emit_returns_base'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 7, 164],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 4]],
        docQ: [[7, 255]],
        wvCount: [[0, 1]],
        wvEmit: [[0, 100]],
        wvDoc: [[0, 1]],
        wvT: [[0, 65]],
      },
    },
    'q255_one_tick_before_arrival'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 7, 165],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 4]],
        docQ: [[7, 255]],
        wvCount: [[0, 1]],
        wvEmit: [[0, 100]],
        wvDoc: [[0, 1]],
        wvT: [[0, 65]],
      },
    },
    'q255_exact_arrival'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 7, 220],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 7]],
        docQ: [[7, 255]],
        wvCount: [[0, 2]],
        wvEmit: [[0, 100], [1, 200]],
        wvDoc: [[0, 1], [1, 7]],
        wvT: [[0, 65], [1, 65]],
      },
    },
    'two_waves_only_first_arrived'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 7, 265],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 7]],
        docQ: [[7, 255]],
        wvCount: [[0, 2]],
        wvEmit: [[0, 100], [1, 200]],
        wvDoc: [[0, 1], [1, 7]],
        wvT: [[0, 65], [1, 65]],
      },
    },
    'two_waves_both_arrived'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 12, 133],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 4]],
        docQ: [[12, 128]],
        wvCount: [[0, 1]],
        wvEmit: [[0, 100]],
        wvDoc: [[0, 8]],
        wvT: [[0, 65]],
      },
    },
    'q128_mid_arrival'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 0, 3072 + 7, 220],
    {
      kind: 'engine',
      patch: {
        docBase: [[0, 7]],
        docQ: [[7, 255]],
        wvCount: [[0, 2]],
        wvEmit: [[0, 100], [1, 200]],
        wvDoc: [[0, 1], [1, 7]],
        wvT: [[0, 65], [1, 65]],
      },
    },
    'cell_idx_mod_3072'
  );
  add(
    'getEffectiveDoctrineAtCell',
    ['__ENGINE__', 17, 10, 300],
    {
      kind: 'engine',
      patch: {
        docBase: [[1, 3]],
        docQ: [[3072 + 10, 100]],
        wvCount: [[1, 4]],
        wvEmit: [[4, 50], [5, 150], [6, 250], [7, 290]],
        wvDoc: [[4, 0], [5, 2], [6, 5], [7, 8]],
        wvT: [[4, 65], [5, 80], [6, 97], [7, 120]],
      },
    },
    'four_waves_faction17'
  );
  for (let i = 0; i < 14; i++) {
    const f = randInt(rng, 0, 15);
    const cell = randInt(rng, 0, 6143);
    const cMod = cell % 3072;
    const cnt = randInt(rng, 0, 4);
    const wvEmit = [];
    const wvDoc = [];
    const wvT = [];
    for (let s = 0; s < cnt; s++) {
      wvEmit.push([f * 4 + s, randInt(rng, 10, 400)]);
      wvDoc.push([f * 4 + s, randInt(rng, 0, 8)]);
      wvT.push([f * 4 + s, [65, 80, 97, 120][randInt(rng, 0, 3)]]);
    }
    const tick = randInt(rng, 0, 550);
    add(
      'getEffectiveDoctrineAtCell',
      ['__ENGINE__', f, cell, tick],
      {
        kind: 'engine',
        patch: {
          docBase: [[f, randInt(rng, 0, 8)]],
          docQ: [[f * 3072 + cMod, randInt(rng, 0, 255)]],
          wvCount: [[f, cnt]],
          wvEmit,
          wvDoc,
          wvT,
        },
      },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 10. isOverrideAllowedM25(overrideId)
  // ---------------------------------------------------------------------------
  const overrideEdge = [
    [['cannibalize'], 'cannibalize'],
    [['decapitation'], 'decapitation'],
    [['overclock_rep'], 'retired_overclock'],
    [['unfiltered_mut'], 'retired_unfiltered'],
    [['volatile_compress'], 'retired_volatile'],
    [[''], 'empty'],
    [['CANNIBALIZE'], 'upper_case'],
    [['cannibalize '], 'trailing_space'],
    [[' decapitation'], 'leading_space'],
    [[null], 'null'],
    [[undefined], 'undefined'],
    [[0], 'zero'],
    [[1], 'one'],
    [[true], 'bool_true'],
    [[{}], 'obj'],
    [[['cannibalize']], 'array'],
  ];
  for (const [args, tag] of overrideEdge) {
    add('isOverrideAllowedM25', args, null, tag);
  }
  const sampleOverrideNames = [
    'cannibalize',
    'decapitation',
    'overclock_rep',
    'pulse_surge',
    'quorum_shift',
    'drift_lock',
  ];
  for (let i = 0; i < 6; i++) {
    const pick = sampleOverrideNames[randInt(rng, 0, sampleOverrideNames.length - 1)];
    add('isOverrideAllowedM25', [pick], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 11. computeFocalBandwidth(radius)
  // ---------------------------------------------------------------------------
  const focalBwEdge = [
    [[0.06], 'min_006'],
    [[0.11], 'mid_011'],
    [[0.22], 'max_022'],
    [[0.01], 'below_min'],
    [[0], 'zero'],
    [[-0.5], 'neg'],
    [[0.2201], 'just_above_max'],
    [[0.50], 'above_max'],
    [[100], 'huge'],
    [[NaN], 'nan'],
    [[Infinity], 'pos_inf'],
    [[-Infinity], 'neg_inf'],
    [[null], 'null'],
    [[undefined], 'undefined'],
  ];
  for (const [args, tag] of focalBwEdge) {
    add('computeFocalBandwidth', args, null, tag);
  }
  for (let i = 0; i < 12; i++) {
    add('computeFocalBandwidth', [randFloat(rng, -0.05, 0.35)], null, `rand${i}`);
  }

  // ---------------------------------------------------------------------------
  // 12. computeUnifiedBandwidth(pingFocusSum, fcActive, fcRadius, fcTailTicks, avAlive, avIsVanguard)
  // ---------------------------------------------------------------------------
  const unifiedBwEdge = [
    [[0, false, 0.11, 0, false, false], 'all_off'],
    [[0.25, true, 0.11, 0, true, true], 'spec_active_vanguard'],
    [[0.50, true, 0.22, 0, true, false], 'spec_overload'],
    [[0, false, 0.11, 30, false, false], 'spec_tail30'],
    [[0, false, 0.22, 60, false, false], 'tail60_max_r'],
    [[0, true, 0.11, 30, false, false], 'active_ignores_tail'],
    [[0, false, 0.11, -10, false, false], 'neg_tail'],
    [[0.50, false, 0.11, 0, false, false], 'u_exact_050'],
    [[0.5001, false, 0.11, 0, false, false], 'u_just_over_050'],
    [[1.0, false, 0.11, 0, false, false], 'u_exact_100'],
    [[1.0001, false, 0.11, 0, false, false], 'u_just_over_100'],
    [[0, false, 0.11, 0, false, true], 'av_dead_vanguard_true'],
    [[0, 1, 0.11, 0, 1, 0], 'numeric_truthy_flags'],
    [[-0.5, false, 0.11, 0, false, false], 'neg_ping'],
    [[NaN, true, 0.11, 0, false, false], 'nan_ping'],
    [[Infinity, false, 0.11, 0, false, false], 'inf_ping'],
  ];
  for (const [args, tag] of unifiedBwEdge) {
    add('computeUnifiedBandwidth', args, null, tag);
  }
  for (let i = 0; i < 16; i++) {
    add(
      'computeUnifiedBandwidth',
      [
        randFloat(rng, 0, 1.2),
        rng() < 0.5,
        randFloat(rng, 0.04, 0.28),
        randInt(rng, 0, 60),
        rng() < 0.5,
        rng() < 0.5,
      ],
      null,
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 13. stepFocalCoherenceTick(engine, faction, pingFocusSum, coreDist = 1.0, coreBesieged = false)
  // ---------------------------------------------------------------------------
  add('stepFocalCoherenceTick', [{ m25: null }, 0, 0, 1.0, false], null, 'guard_null_m25');
  add('stepFocalCoherenceTick', [{ m25: {} }, 0, 0, 1.0, false], null, 'guard_no_presence');
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0],
    { kind: 'engine', patch: { fcActive: [[0, 1]] } },
    'active_default_args'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 300]], fcKappaQ: [[0, 0]] } },
    'active_far_drain1'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 0.05, false],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 300]], fcKappaQ: [[0, 0]] } },
    'active_close_drain3'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 0.05, true],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 300]], fcKappaQ: [[0, 0]] } },
    'active_close_besieged_drain1'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 0.135, false],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 300]], fcRadius: [[0, 0.11]] } },
    'active_mid_overlap_drain2'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 0.05, false],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 2]], fcKappaQ: [[0, 500]] } },
    'active_forced_release_drain3'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 1]], fcQ: [[0, 1]], fcKappaQ: [[0, 3950]] } },
    'active_forced_release_exact_kappa_cap'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 10]], fcKappaQ: [[0, 500]], fcQ: [[0, 100]] } },
    'inactive_tail_decrement'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 0]], fcKappaQ: [[0, 100]], fcQ: [[0, 300]] } },
    'inactive_kappa_floor_gain1'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0.30, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 0]], fcQ: [[0, 300]] } },
    'inactive_mid_A_gain0'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0.25, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 0]], fcQ: [[0, 300]] } },
    'inactive_exact_A075_gain1'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0.60, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 0]], fcQ: [[0, 300]] } },
    'inactive_low_A_no_gain'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 0, 0, 1.0, false],
    { kind: 'engine', patch: { fcActive: [[0, 0]], fcTailTicks: [[0, 0]], fcQ: [[0, 600]] } },
    'inactive_q_cap600'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 3, 0.4, 0.5, false],
    { kind: 'engine', patch: { lastU: 0.42, lastA: 0.58, lastLambda: 0, fcActive: [[3, 1]] } },
    'non_f0_preserves_telemetry'
  );
  add(
    'stepFocalCoherenceTick',
    ['__ENGINE__', 16, 0.4, 0.5, false],
    { kind: 'engine', patch: { lastU: 0.1, fcActive: [[0, 1]] } },
    'f16_updates_f0_telemetry'
  );
  for (let i = 0; i < 16; i++) {
    const f = randInt(rng, 0, 15);
    const active = rng() < 0.5 ? 1 : 0;
    add(
      'stepFocalCoherenceTick',
      ['__ENGINE__', f, randFloat(rng, 0, 1.1), randFloat(rng, 0, 0.8), rng() < 0.3],
      {
        kind: 'engine',
        patch: {
          fcActive: [[f, active]],
          fcRadius: [[f, randFloat(rng, 0.05, 0.25)]],
          fcQ: [[f, randInt(rng, 0, 600)]],
          fcKappaQ: [[f, randInt(rng, 0, 4000)]],
          fcTailTicks: [[f, active ? 0 : randInt(rng, 0, 60)]],
          avAlive: [[f, rng() < 0.5 ? 1 : 0]],
          avIsVanguard: [[f, rng() < 0.5 ? 1 : 0]],
        },
      },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 14. stepQuorumLockdownNode(pr, nodeIdx, hostileCount, friendlyCount)
  // ---------------------------------------------------------------------------
  add('stepQuorumLockdownNode', [null, 0, 20, 10], null, 'guard_null_pr');
  add('stepQuorumLockdownNode', ['__PRESENCE__', -1, 20, 10], { kind: 'presence' }, 'guard_neg_node');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 256, 20, 10], { kind: 'presence' }, 'guard_node256');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 999, 20, 10], { kind: 'presence' }, 'guard_node999');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 0, 7, 10], { kind: 'presence' }, 'idle_below_min8');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 0, 8, 0], { kind: 'presence' }, 'idle_exact_min8');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 255, 10, 21], { kind: 'presence' }, 'idle_odd_below11');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 255, 11, 21], { kind: 'presence' }, 'idle_odd_exact11');
  add(
    'stepQuorumLockdownNode',
    ['__PRESENCE__', 5, 0, 100],
    { kind: 'presence', patch: { anQuorum: [[5, 50]] } },
    'active_decrement'
  );
  add(
    'stepQuorumLockdownNode',
    ['__PRESENCE__', 5, 0, 100],
    { kind: 'presence', patch: { anQuorum: [[5, 1]] } },
    'active_final_tick_sets_refract'
  );
  add(
    'stepQuorumLockdownNode',
    ['__PRESENCE__', 5, 100, 0],
    { kind: 'presence', patch: { anQuorum: [[5, 0]], anQuorumRefract: [[5, 450]] } },
    'refract_blocks_retrigger'
  );
  add(
    'stepQuorumLockdownNode',
    ['__PRESENCE__', 5, 100, 0],
    { kind: 'presence', patch: { anQuorum: [[5, 0]], anQuorumRefract: [[5, 1]] } },
    'refract_final_tick'
  );
  add('stepQuorumLockdownNode', ['__PRESENCE__', 1, -5, -10], { kind: 'presence' }, 'neg_counts');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 1, NaN, 10], { kind: 'presence' }, 'nan_hostile');
  add('stepQuorumLockdownNode', ['__PRESENCE__', 1, Infinity, 10], { kind: 'presence' }, 'inf_hostile');
  for (let i = 0; i < 16; i++) {
    const node = randInt(rng, 0, 255);
    const mode = i % 3;
    const patch =
      mode === 0
        ? {}
        : mode === 1
          ? { anQuorum: [[node, randInt(rng, 1, 200)]] }
          : { anQuorumRefract: [[node, randInt(rng, 1, 450)]] };
    add(
      'stepQuorumLockdownNode',
      ['__PRESENCE__', node, randInt(rng, 0, 40), randInt(rng, 0, 50)],
      { kind: 'presence', patch },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 15. stepArchiveInterestWindow(pr, faction, freeCapRatio, cradleState = 'none')
  // ---------------------------------------------------------------------------
  add('stepArchiveInterestWindow', ['__PRESENCE__', 0, 0.30], { kind: 'presence' }, 'default_cradle');
  add('stepArchiveInterestWindow', ['__PRESENCE__', 0, 0.30, 'none'], { kind: 'presence' }, 'spec_none_growth');
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 0, 0.05, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[0, 0.10]] } },
    'spec_decay'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 0, 0.50, 'consumed'],
    { kind: 'presence', patch: { archiveInterest: [[0, 0.18]] } },
    'spec_consumed_clamp'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 1, 0.30, 'preserved'],
    { kind: 'presence', patch: { archiveInterest: [[1, 0.24]] } },
    'preserved_near_cap'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 2, 0.10, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[2, 0.05]] } },
    'ratio_exact_010'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 2, 0.0999, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[2, 0.05]] } },
    'ratio_just_below_010'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 3, 0, 'preserved'],
    { kind: 'presence', patch: { archiveInterest: [[3, 0.20]] } },
    'ratio_zero'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 3, -0.5, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[3, 0.12]] } },
    'ratio_neg'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 4, 1.0, 'unknown_state'],
    { kind: 'presence', patch: { archiveInterest: [[4, 0.08]] } },
    'unknown_cradle_defaults_020'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 16, 0.30, 'preserved'],
    { kind: 'presence', patch: { archiveInterest: [[0, 0.10]] } },
    'faction16_wrap'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', -1, 0.30, 'consumed'],
    { kind: 'presence', patch: { archiveInterest: [[15, 0.05]] } },
    'faction_neg1_wrap'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 0, Infinity, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[0, 0.05]] } },
    'ratio_inf'
  );
  add(
    'stepArchiveInterestWindow',
    ['__PRESENCE__', 0, NaN, 'none'],
    { kind: 'presence', patch: { archiveInterest: [[0, 0.05]] } },
    'ratio_nan'
  );
  const cradleStates = ['none', 'preserved', 'consumed', 'other'];
  for (let i = 0; i < 16; i++) {
    const f = randInt(rng, 0, 15);
    const curA = randFloat(rng, 0, 0.26);
    const ratio = randFloat(rng, 0, 0.8);
    const cs = cradleStates[randInt(rng, 0, cradleStates.length - 1)];
    add(
      'stepArchiveInterestWindow',
      ['__PRESENCE__', f, ratio, cs],
      { kind: 'presence', patch: { archiveInterest: [[f, curA]] } },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 16. tryTransferPlasmid(pr, srcIdx, dstIdx, faction, isChainSrc, isChainDst, isMyxococcus, rngVal, isImprovDir = false)
  // ---------------------------------------------------------------------------
  add('tryTransferPlasmid', [null, 0, 1, 0, false, false, false, 0.1, false], null, 'guard_null_pr');
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, true, false, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'guard_chain_src'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, true, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'guard_chain_dst'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, 0]], plasTTL: [[0, 90]] } },
    'reject_src_empty'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 0]] } },
    'reject_src_ttl0'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 3, 0)]], plasTTL: [[0, 31]] } },
    'reject_src_gen3'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.0, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 3)]], plasTTL: [[0, 90]] } },
    'reject_src_transfers3'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.0, false],
    {
      kind: 'presence',
      patch: {
        plas: [[0, packLocal(3, 1, 0)], [1, packLocal(2, 2, 0)]],
        plasTTL: [[0, 63], [1, 44]],
      },
    },
    'reject_dst_equal_nextgen'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.05, false],
    {
      kind: 'presence',
      patch: {
        plas: [[0, packLocal(3, 1, 0)], [1, packLocal(2, 3, 0)]],
        plasTTL: [[0, 63], [1, 31]],
      },
    },
    'allow_dst_higher_gen_overwrite'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.05, false],
    {
      kind: 'presence',
      patch: {
        plas: [[0, packLocal(3, 2, 0)], [1, packLocal(2, 0, 0)]],
        plasTTL: [[0, 44], [1, 0]],
      },
    },
    'allow_dst_expired_ttl0'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.34, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'spec_beneficial_succeed'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.35, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'spec_rng_exact_p_fail'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.34],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'default_improv_omitted'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.50, true],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'improv_dir_boost_succeed'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, true, 0.43, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'myxococcus_boost_succeed'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, true, 0.63, true],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'both_boosts_under_cap'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, true, 0.66, true],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'both_boosts_above_cap'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 2, false, false, false, 0.1, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(8, 0, 0)]], plasTTL: [[0, 90]] } },
    'deleterious_id8'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 2, false, false, false, 0.05, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(11, 2, 1)]], plasTTL: [[0, 44]] } },
    'deleterious_id11_gen2'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 3, false, false, false, 0.1, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(13, 0, 0)]], plasTTL: [[0, 90]] } },
    'phage_id13_no_xp_or_counters'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.1, false],
    {
      kind: 'presence',
      patch: {
        plas: [[0, packLocal(4, 0, 0)]],
        plasTTL: [[0, 90]],
        plasWindowXp: [[0, 14.9]],
      },
    },
    'xp_cap15_clamp'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, 0.1, false],
    {
      kind: 'presence',
      patch: {
        plas: [[0, packLocal(4, 0, 0)]],
        plasTTL: [[0, 90]],
        plasWindowXp: [[0, 15.0]],
      },
    },
    'xp_already_at_15'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, NaN, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'rng_nan'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 0, false, false, false, -0.1, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(3, 0, 0)]], plasTTL: [[0, 90]] } },
    'rng_neg'
  );
  add(
    'tryTransferPlasmid',
    ['__PRESENCE__', 0, 1, 17, false, false, false, 0.1, false],
    { kind: 'presence', patch: { plas: [[0, packLocal(5, 0, 0)]], plasTTL: [[0, 90]] } },
    'faction17_wrap'
  );
  for (let i = 0; i < 20; i++) {
    const srcIdx = randInt(rng, 0, 31);
    let dstIdx = randInt(rng, 0, 31);
    if (dstIdx === srcIdx) dstIdx = (srcIdx + 1) & 31;
    const f = randInt(rng, 0, 15);
    const srcId = randInt(rng, 1, 15);
    const srcGen = randInt(rng, 0, 3);
    const srcTr = randInt(rng, 0, 3);
    const dstHas = rng() < 0.4;
    const plas = [[srcIdx, packLocal(srcId, srcGen, srcTr)]];
    const plasTTL = [[srcIdx, rng() < 0.85 ? randInt(rng, 1, 90) : 0]];
    if (dstHas) {
      plas.push([dstIdx, packLocal(randInt(rng, 1, 15), randInt(rng, 0, 3), randInt(rng, 0, 3))]);
      plasTTL.push([dstIdx, rng() < 0.7 ? randInt(rng, 1, 90) : 0]);
    }
    add(
      'tryTransferPlasmid',
      [
        '__PRESENCE__',
        srcIdx,
        dstIdx,
        f,
        rng() < 0.1,
        rng() < 0.1,
        rng() < 0.4,
        randFloat(rng, 0, 0.75),
        rng() < 0.4,
      ],
      {
        kind: 'presence',
        maxProbes: 64,
        patch: {
          plas,
          plasTTL,
          plasWindowXp: [[f, randFloat(rng, 0, 15.5)]],
        },
      },
      `rand${i}`
    );
  }

  // ---------------------------------------------------------------------------
  // 17. clearPlasmidsOnRecession(pr)
  // ---------------------------------------------------------------------------
  add('clearPlasmidsOnRecession', [null], null, 'guard_null');
  add('clearPlasmidsOnRecession', [undefined], null, 'guard_undefined');
  add('clearPlasmidsOnRecession', ['__PRESENCE__'], { kind: 'presence', maxProbes: 32 }, 'empty_state');
  add(
    'clearPlasmidsOnRecession',
    ['__PRESENCE__'],
    {
      kind: 'presence',
      maxProbes: 32,
      patch: {
        plas: { fill: 101 },
        plasTTL: { fill: 63 },
        plasCarrierCount: { fill: 12 },
        plasDelCount: { fill: 4 },
        plasWindowXp: { fill: 9.5 },
        docBase: [[0, 7]],
        fcQ: [[0, 450]],
      },
    },
    'populated_clears_only_plasmids'
  );
  for (let i = 0; i < 6; i++) {
    const nProbes = randInt(rng, 8, 128);
    const plas = [];
    const plasTTL = [];
    for (let k = 0; k < 5; k++) {
      const idx = randInt(rng, 0, nProbes - 1);
      plas.push([idx, randInt(rng, 1, 255)]);
      plasTTL.push([idx, randInt(rng, 1, 90)]);
    }
    add(
      'clearPlasmidsOnRecession',
      ['__PRESENCE__'],
      {
        kind: 'presence',
        maxProbes: nProbes,
        patch: {
          plas,
          plasTTL,
          plasCarrierCount: [[randInt(rng, 0, 15), randInt(rng, 1, 100)]],
          plasDelCount: [[randInt(rng, 0, 15), randInt(rng, 1, 100)]],
          plasWindowXp: [[randInt(rng, 0, 15), randFloat(rng, 0.2, 15)]],
        },
      },
      `rand${i}`
    );
  }

  return cases;
}
