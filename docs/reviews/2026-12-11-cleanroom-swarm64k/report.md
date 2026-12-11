# Clean-Room Audit Report: `swarm64k` Pure Core

- **Target module**: `src/sim/swarm64k.js` (pure core subset: `SWARM64K_MAX`, `SWARM64K_MAX_FACTIONS`, `packProbeWord`, `unpackProbeWord`, `createSwarm64kPool`, `getFactionSlotQuota`, `spawnSwarm64kProbe`, `killSwarm64kProbe`, `computeSunVector`, `isPointNightside`, `applyNightsideSolarTrim`)
- **Date**: 2026-12-11
- **Spec file**: `docs/reviews/2026-12-11-cleanroom-swarm64k/spec.md`
- **Inputs file**: `docs/reviews/2026-12-11-cleanroom-swarm64k/inputs.mjs`
- **Raw differences**: `docs/reviews/2026-12-11-cleanroom-swarm64k/differences.json`
- **Comparison runner**: `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/swarm64k/compare.mjs`

---

## 1. Status

- **Spec SHA-256** (verified against `spec.sha256`): `3034f5bcfd512c9e68fdf397c87e876d34ad8bf113d47167b83ac5a4002dd98e`
- **Step 1 — Held-out oracle on old code (`node tests/m25_a50b.test.mjs`)**: **PASS** (`ALL_M25_A50B_TESTS_PASS (4/4)`; 65,535-probe D72 parity benchmark `p50=0.975ms`, `p95=1.047ms`, `p99=1.135ms`).
- **Step 4 — Old vs Old self-check**: **PASS** (`0` differences across all `385` inputs; `0` thrown exceptions).
- **Step 4 — Differential comparison (`old` vs `build_1`, `build_2`, `build_3`)**: **PASS** (`385/385` exact matches on `build_1`, `385/385` on `build_2`, `385/385` on `build_3`; `0` constant diffs; `0` strict `Object.is` diffs on scalar/object outputs; `0` thrown exceptions).
- **Step 4 — Held-out oracle on rebuilds**: Not run directly against `tests/m25_a50b.test.mjs` because the cleanroom scope is the pure-core subset and omits `stepSwarm64k` / `createSwarmMessageFrame` / `createBlobWorkerUrl` (which `A51-03` tests).
- **Step 5 — Clean-room token check**: **NOTE (spec-leaked local variable)** — 3 of 4 explorer-assigned old-code tokens (`repulseScale`, `killedThisTick`, `rowN`) had `0` hits across all 3 builds. The 4th token (`neededOther`) had `3` hits in each build because it appeared verbatim in `spec.md` lines 175 and 177 (copied by the spec writer into the behavioral spec, not read from `src/sim/swarm64k.js` by builders). Clean-room status is `"by instruction, self-reported"`.

---

## 2. Counts

| Metric | Count |
|---|---:|
| Total deterministic inputs (`inputs.mjs`) | 385 |
| Independent rebuilds compared | 3 (`build_1`, `build_2`, `build_3`) |
| Total `(input, build)` comparisons executed | 1,155 |
| Old-vs-old differences | 0 |
| Exported constant differences | 0 |
| Total differences across all builds | 0 |
| — `old code leaks or is wrong` | 0 |
| — `a build leaks or is wrong` | 0 |
| — `only the label or format differs` | 0 |
| — `a build does more than the contract` | 0 |

---

## 3. Differences

| id | input | old output | new output | build | group | real input reaches it | reproduced by hand |
|---|---|---|---|---|---|---|---|
| *(none)* | — | — | — | — | — | — | — |

All 385 inputs across all 9 pure-core functions (`packProbeWord`: 54, `unpackProbeWord`: 54, `createSwarm64kPool`: 2, `getFactionSlotQuota`: 38, `spawnSwarm64kProbe`: 56, `killSwarm64kProbe`: 38, `computeSunVector`: 44, `isPointNightside`: 51, `applyNightsideSolarTrim`: 48) produced bit-identical return values and post-call pool states across `old`, `build_1`, `build_2`, and `build_3`.

---

## 4. Clean room

- **Clean-room status**: `"by instruction, self-reported"`
- **Builder tool-call audit summary**: Every builder (`build_1`, `build_2`, `build_3`) self-reported reading only `ORIGINAL_REQUEST.md` and `docs/reviews/2026-12-11-cleanroom-swarm64k/spec.md`, writing only its own `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/swarm64k/build_N.mjs`, and running an inline Node self-check on its own build (zero reads of `src/`, `tests/`, other builds, or web tools). Transcripts were not independently inspected by this step.
- **Step 5 distinctive old-code token search**:

| Token | Old code (`src/sim/swarm64k.js`) | `build_1.mjs` | `build_2.mjs` | `build_3.mjs` | Notes |
|---|---:|---:|---:|---:|---|
| `neededOther` | 3 (L124, L126) | 3 | 3 | 3 | Appeared verbatim in `spec.md` L175/L177; builders took it from `spec.md`, not old code. |
| `repulseScale` | 3 (L181, L194, L195) | 0 | 0 | 0 | Clean (0 hits in rebuilds; lives in out-of-scope `stepSwarm64k`). |
| `killedThisTick` | 3 (L308, L321, L324) | 0 | 0 | 0 | Clean (0 hits in rebuilds; lives in out-of-scope `stepSwarm64k`). |
| `rowN` | 2 (L190, L195) | 0 | 0 | 0 | Clean (0 hits in rebuilds; lives in out-of-scope `stepSwarm64k`). |

---

## 5. Limits

- **Platform not tested**: All runs executed in Linux Node.js (V8); browser WebGL/Worker runtime, Safari/Firefox TypedArray edge behaviors, and GPU VBO upload paths were not tested here.
- **All builds share one spec**: `build_1`, `build_2`, and `build_3` were all implemented from the same frozen `spec.md` (`sha256: 3034f5bcfd512c9e68fdf397c87e876d34ad8bf113d47167b83ac5a4002dd98e`). Any ambiguity or omission shared by `spec.md` and `src/sim/swarm64k.js` would not produce a differential discrepancy.
- **Inputs come from the same spec**: `inputs.mjs` (385 cases) was authored from `spec.md` rather than from production telemetry or fuzzing against the full simulation loop.
- **Scope boundary**: Only the pure-core subset was rebuilt; `stepSwarm64k`, `createSwarmMessageFrame`, and `createBlobWorkerUrl` were outside this cleanroom scope and remain covered by `tests/m25_a50b.test.mjs`.

---

## 6. Choices

1. **Keep the old code unchanged** *(recommended)*: Zero differences were found across all 385 inputs and 3 independent cleanroom rebuilds, and the held-out oracle `tests/m25_a50b.test.mjs` passes 4/4 (including the 65,535-probe D72 parity benchmark). No defect in `src/sim/swarm64k.js` pure core was identified.
