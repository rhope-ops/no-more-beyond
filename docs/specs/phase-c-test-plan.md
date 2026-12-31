# Phase C (M4) test plan: acceptance checks A82 to A96, waves C1 to C6

Status: draft for Administrator review (2026-12-12). Spec: [`von-neumann-phase-c-spec.md`](von-neumann-phase-c-spec.md). The spec owns every number, rule and requirement text. This file owns the map from each check to its tests, and the wave order. It does not copy spec text.

## How the tests work

- Each test file is a plain node script (or one Python script). Run: `node tests/<file>`; for the browser file: `python3 tests/m4_visual_e2e.py`.
- Shared runner: `tests/m4_harness.mjs`. It prints `[PASS]`, `[SKIP]` or `[FAIL]`, and exits 0 unless a test fails.
- A test is live when `GAME` has an `m4` key and `src/sim/m4.js` exports every name the test needs. If not, the test prints `[SKIP] <id> <name> (pending: <wave>)`. The test turns live by itself when the wave lands.
- Test id format: `A<check>-<nn>`. The skip text names the wave that makes the test green.
- Numbers in the test bodies come from the spec (`SPEC` table in `tests/m4_harness.mjs` and inline). Numbers marked `(REC)` in the spec stay provisional; the test uses the spec value.
- Only these tests run today: `A82-01` (flag-off, two runs hash equal) and `A92-00` (the M3 seam baseline). All others skip.

## Probe contract (provisional names)

The spec names no code API. The test bodies call the names below. All of them are guesses. The wave that builds a feature must match the name, or change the test and this table in the same commit. The names are one open question (Q0).

- Module `src/sim/m4.js`. Engine config `{ m4: true }` (same pattern as `config.m25`).
- Constants: `M4_VERSION`, `DIRECTIONS`, `SCALES`, `CASTES`, `PHASE_ORDER`, `PICKS_PER_WINDOW`, `RELAY_MODULES`, `RELAY_TYPES`, `DEPOSIT_FLAGS`, `FLAG_CORRUPT`, `FLAG_FROST`, `FLAG_BLACKBOX`, `ARCHETYPE_SEEDS`, `LINEAGES`, `M4_SEAM_SCALARS`.
- Functions: see the `needs` list of each test in the files. A search for `'src/sim/m4.js'` and `needs` in `tests/m4_*.test.mjs` lists all of them.
- Browser file: reads `window.__nmb.getEngine().m4.*` probes (names in the file).

## Check map

R and E rows come from the spec table "Acceptance checks". Wave = the wave that makes the test green.

| Check | R / E rows | Test file | Test ids | Setup | Assertion (spec numbers) | Seed or steps | Wave |
|---|---|---|---|---|---|---|---|
| A82 | R93, R102, E103 | `tests/m4_core.test.mjs` | `A82-01` live now; `A82-02` | Engines `{m4:false}` and `{}`; a legacy `v:2` save | Flag-off hash equals the no-flag hash and repeats bit-identically. Legacy `improvisation`, `Architect`, `Balanced` migrate to `consolidation`, `Logistic`, Swarm (high headcount) or Condensed; Mastery XP kept; `m4Version` 1; 8-axis genomes; `intelMatrix`; fields clamped; migration is idempotent | Seeds 771122, 20261209, 5; 40 steps | C1 (golden pin: Q1) |
| A83 | R94, R95, R103, E96 | `tests/m4_core.test.mjs` | `A83-01` to `A83-07` | Pure functions plus one engine | 4 Directions; 2 Scales; 5 Castes (5x5 = 25 cells); no `Architect`. Director adds `coherenceCapacity` where it stands. Merge keeps mass 1:1, carries mass-weighted HP, cargo, XP, no free heal. Quota: reserve `floor(0.5*maxProbes/hives)` each, rest is commons, for 65,535, 131,072, 524,288; Schism child carved from parent only. Cap condensation: Condensed 100% hull; Swarm 75% hull, 25% `FLAG_CORRUPT` Slag, +0.08 drift. Tax equals closed form with gamma 1.35. E96: no probe deleted; no-split keeps elites | Seeds 31337, 4242; 600 steps | C1 |
| A84 | R96, R104, E105, E109 | `tests/m4_core.test.mjs` | `A84-01`, `A84-02` (C4); `A84-03`, `A84-04` (C3) | Engine `{m4:true}` | Phases run Orientation, Introspection, Accumulation; window 1 has no rival intel. 5 offered, pick 2, 3 pools = 6 picks, 1 reroll per pool, 4 weighted slots + 1 off-Direction slot at +1 rarity. Archive banks at Core, Field at powered Relay, Autonomy in place and Volatile. Trial odds: cold and low-Drift favor Revelation; hot and contested favor Aberration; raid drops 50% escrow as `FLAG_BLACKBOX`, 0 deleted | Seeds 99, 1234, 77, 8 | C3 and C4 (split above) |
| A85 | R97, R98, R103, E97, E99 | `tests/m4_solar.test.mjs` | `A85-01` to `A85-08` | Engine `{m4:true}`; pure Flux functions | Tilt 0 to 28 deg; same seed same sky; 1 to 2 eclipses of 20 to 30 s; no `rng.world` draw. Flux formula; -70% at Flux 0; never below 0; Core floor `1.0+0.5*(tier-1)`. Recession: `fac >= 0`, 15 s Twilight, every longitude settles, no single-tick spike. 1 Relay chassis with 4 Modules; 1 Deposit pool with 4 flags; 1 Terminator XP decay (halves once). Heliostat: sunlit source, max 8 per faction, 3 beams = Solar Burning. Dust occludes; Solar Storm +40% `L_star`; Ion Storm zeroes local capacity. Fault Quake: 0 minted, severs crossing links. Window-boundary mass delta 0 | Seeds 2026, 55, 12, 21, 808, 60606; 6000 steps for `A85-03` | C2 (`A85-04`: C1; Q5) |
| A86 | R98, E98, E101 | `tests/m4_visual_e2e.py` | `A86-01` to `A86-03` | Page `v2.html?m4=1` | Umbra Disc is a `vec4`, from the `eclipse` substream; asymmetric path; Energy never negative; `lastDrawCalls <= 20`, 0 new draws | Seed 424242424 | C2 |
| A87 | R99, E100, E106, E107 | `tests/m4_visual_e2e.py` | `A87-01` to `A87-04` | Page `v2.html?m4=1` | At most 3 interrupts per window; cooldown at least 250 steps; dilated budget at most 200 steps. Tap = Ping, hold = Gaze. Dilation not in hash; replay bit-identical. Auto-Cycle bypass; modal falls back to Threat Ticker; reduced-motion crossfade at most 600 ms | Seed 424242424; 5000 steps | C5 (`A87-02`: C1) |
| A88 | R100, E104 | `tests/m4_parity.test.mjs` | `A88-01` to `A88-05` | Pure functions; bot matches | 8-axis `Int16Array`; jitter within 15% of seed; commit order-independent; stateless tie-break, 0 `rng.world` drift. Plasmid copies 1 row; Schism child mutated; targeted Phage scrambles 1 axis for 1 window. 50 seeds bit-identical, 0 cheats. Mirror win share 50 +/- 7% | Seeds 1 to 50; mirror: 200 matches (Q6) | C5 |
| A89 | R94, R99, R100 | `tests/m4_parity.test.mjs` | `A89-01`, `A89-02` | Bot ladder; stratified runs | B5 is 65 to 75% of best active bot (+33 to 54% edge). 400 seeds over 7 lineages: Swarm and Condensed each at most 62% win share | 50 seeds (B5); 400 seeds | C6 |
| A90 | R101 | `tests/m4_solar.test.mjs` | `A90-01` to `A90-07` (one per exploit); `A90-08` ledger | Pure functions; engine soak | Each of the 7 R101 exploits fails its assertion (order as R101 list). Ledger delta 0 across at least 3 and up to 10 window boundaries | Seed 90210; 30000 steps | C2 (ledger, 4, 5), C1 (2, 6), C4 (1, 7), C5 (3); full suite C6 |
| A91 | R93 to R105 | `tests/m4_parity.test.mjs` | `A91-01`, `A91-02` | 131,072 probes; W10 Hostile soak | Overhead at most 0.04 ms/step mean; genome scorer under 0.02 ms/window; `intelPct` under 0.01 ms/step. p99 under 2.0 ms/step over 6000 steps; 0 hot-loop allocs | 600 and 6000 steps (Q7) | C6 |
| A92 | R102, R104 | `tests/m3_m4_seam.test.mjs` | `A92-00` live now; `A92-01` to `A92-04` | Pure functions | 8 scalars round-trip bit-identically. Dehydrated tax equals live tax. Star-Lifting lowers `L_star`; coverage raises `sysOcclusion` per world; Shade Arrays use the same Flux. Frozen Space extras gated off (Q12) | None | C3 |
| A93 | R105, R96, E108 | `tests/m4_intel.test.mjs`, `tests/m4_visual_e2e.py` | `A93-01` to `A93-05`; `A93-06`, `A93-07` | Intel matrix; page | `intelPct` rises while shadowing, +35% under Expansion. Scout kill: -20 per cluster, floor 0, then -8 per second, then STALE (Q8). Overlay LIVE at 70 and up, PARTIAL 35 to 69, STALE below 35 (Q9). Tags show iff `intelPct >= 50`, else `INTEL INSUFFICIENT`. Spoof 1 per window; pierced at 85 or by contact; same rules for rivals (Q10). Overlay: 0 draws, at most 3 lines, hidden by `H` | Seeds 93 to 95 | C4 |
| A94 | R94, R98, R105, E102 | `tests/m4_core.test.mjs`, `tests/m4_solar.test.mjs`, `tests/m4_intel.test.mjs` | `A94-01` to `A94-04` | Pure functions; engine `{m4:true}` | `E102`: lone 1-probe full-HP hive outside shelter survives dusk (`HP > 0`, `E1` Core respawn intact). `R98`: `Flux < 0.25` gives `-20%` Drift and `+25%` Revelation/Archive consolidation. `R94`: Consolidation gives `+35%` build/repair, `+30%` Capacitor charge, fresh-inflow-only Archive bonus, repair/fortification-only Exhaustion recovery (`0` free halving); sessile `Mycelia` under `Condensed` thickens hubs with `0` deleted links. `R105`: leader `>= 65%` dominance + rival below collapse threshold for `1` window triggers `R34` Domino Vassalage | Seeds 94, 9401 | C4 (sub-checks C1/C2/C4) |
| A95 | R95, R96, R100, R103, R105 | `tests/m4_core.test.mjs`, `tests/m4_parity.test.mjs`, `tests/m4_visual_e2e.py` | `A95-01` to `A95-04` | Engine `{m4:true}`; HUD; card catalog; page | `R103`: Drift/Fidelity HUD attribution caps at `<= 3` named sources. `R105`: `W1`–`W4+` progressive disclosure ladder holds. `R100`/`R95`: `MK-IV`/`MK-V` `Condensed` elites show Nightside Thermal Signatures through fog (`0` new GPU draws, `<= 20` Planet). `R96`: card catalog audit finds `0` bare `+X%` filler cards | Seeds 95, 424242424 | C5 (sub-checks C1/C4/C5) |
| A96 | R93, R102 (Done) | `tests/m4_core.test.mjs`, `tests/m4_visual_e2e.py` | `A96-01` to `A96-03` | Save/load; one-file `v2` bundle; `scripts/check.sh` | `R102`: `m4Version: 1` save/load round-trips all `9` Phase C fields bit-identically with clamping. `R93`: `GAME.m4 = true` flips cleanly; one-file `v2` bundle runs with `0` console/page errors and `<= 20` Planet / `<= 24` Space draws. Done: `scripts/check.sh` exits `CHECK PASS`, `A82-01` flag-off Golden Hash stays bit-identical, fresh review reports `0 MAJOR` | Seeds 771122, 20261209, 5, 424242424 | C6 (sub-check C5) |

## Waves

Order: C1, C2, C3, C4, C5, C6. A wave starts after the gate of the one before it is green. Gates come from the spec table "Phased Delivery Waves". The lists below name tests that must be green, in the order to run them.

### C1 Foundations and Bloat Cuts
Gate checks: A82, A83; flag-off hash bit-identical.
Order: `A82-01`, `A82-02`, `A83-01`, `A83-03`, `A83-04`, `A83-05`, `A83-06`, `A83-02`, `A83-07`. Also green in this wave: `A85-04` (bloat cuts), `A90-02`, `A90-06`, `A87-02` (tap and hold).

### C2 Solar Ecology
Gate checks: A85, A86, A90 (mass conservation); at most 20 Planet draws.
Order: `A85-01`, `A85-02`, `A85-05`, `A85-06`, `A85-03`, `A85-07`, `A85-08`, `A90-08`, `A90-04`, `A90-05`, then `A86-01` to `A86-03`.

### C3 Sited Trials, Doctrine Routing, Live Dyson
Gate checks: A84 (trials and routing: `A84-03`, `A84-04`), A92; 0 regression on M3.
Order: `A92-00` (before and after), `A92-01`, `A92-02`, `A92-03`, `A92-04`, `A84-03`, `A84-04`.

### C4 Active Scouting, Thinking Overlay, Orientation Loop
Gate checks: A84 (full), A93; 0 GPU draws added.
Order: `A93-01` to `A93-05`, `A84-01`, `A84-02`, `A90-01`, `A90-07`, then `A93-06`, `A93-07`.

### C5 Policy Genome, Interrupts, Thermal Signature
Gate checks: A87, A88; 0 replay hash drift.
Order: `A88-01` to `A88-04`, `A88-05`, `A90-03`, then `A87-01`, `A87-03`, `A87-04`.

### C6 Calibration, Anti-Exploit, Ship Gate
Gate checks: A89, A90 (all 8 tests), A91; `scripts/check.sh` prints `CHECK PASS`.
Order: `A90-01` to `A90-08` together, `A89-02`, `A89-01`, `A91-01`, `A91-02`. Then flip `GAME.m4`. Then run every file again with the flag on and `A82-01` with the flag off.

## Open spec questions

- Q0. The spec names no code API. The probe-contract names are guesses. DECIDED 2026-12-12: the wave that builds a feature picks the API name and updates the test and the probe-contract table in the same commit.
- Q1. "Pre-Phase-C Golden Hash": no stored value exists. `A82-01` checks self-consistency only. Where does the pinned value live? DECIDED 2026-12-12: compute the hash on main just before C1 starts and store it in a test fixture file.
- Q2. The legacy save field names in `A82-02` are placeholders (real `v: 2` schema is in `src/sim/save.js`). DECIDED 2026-12-12: use the real v2 field names from `src/sim/save.js`.
- Q3. "Weight 4 slots modestly": no number. Only the 4 + 1 split is tested. DECIDED 2026-12-12: the wave proposes a number with a balance run; the Administrator approves it in the PR.
- Q4. Field Doctrine with no powered Relay: fallback is not stated. The test assumes the Core haul. DECIDED 2026-12-12: with no powered Relay, probes haul to the Core.
- Q5. R103 bloat cuts are in wave C1, but A85 (which tests them) gates wave C2. `A85-04` is tagged C1. DECIDED 2026-12-12: A85 gates C1 (the bloat-cut checks move into the C1 exit gate).
- Q6. Number of mirror matches for `A88-05` is not stated. 200 is a placeholder. DECIDED 2026-12-12: 200 mirror matches.
- Q7. Which machine pins the 0.04 ms/step and 2.0 ms p99 numbers? DECIDED 2026-12-12: the GitHub Actions runner on pull requests sets the limits.
- Q8. Is "-20%" and "-8%/s" a point drop on the 0 to 100 scale or a relative drop? The test assumes points. DECIDED 2026-12-12: point drops on the 0 to 100 scale.
- Q9. Overlay tier names (LIVE, PARTIAL, STALE) and the word STALE for "compromised" overlap. The test assumes 70 is LIVE. DECIDED 2026-12-12: 70 is LIVE; "compromised" gets its own word, SPOOFED, so it does not overlap STALE.
- Q10. Signal Spoof unlock: the spec says W4+ in one place and W2 for the overlay. The test assumes W4+. DECIDED 2026-12-12: W4+ (the overlay shows from W4).
- Q11. "8 scalars" count: depends on whether `tierHist[5]` counts as 5 slots. DECIDED 2026-12-12: `tierHist[5]` counts as 1 scalar (7 single values + the histogram = 8).
- Q12. "Frozen Space extras stay gated off until green": gate by wiring, or by wave exit gate? DECIDED 2026-12-12: gate by the wave exit gate.
- Q13. No M4 bundle target is defined for the browser file. DECIDED 2026-12-12: the same one-file v2 bundle from `tools/build_v2_bundle.py`.
- Q14. The spec "Done" section names A82 to A96, but the table ends at A93. A94, A95, A96 have no definition, so no tests exist for them. DECIDED 2026-12-12: an agent drafts A94, A95, A96 from the spec text; the Administrator approves them before tests are written.
