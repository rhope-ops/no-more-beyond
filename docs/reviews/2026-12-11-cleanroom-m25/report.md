# Clean-Room Audit Report: `m25` Pure Core

- **Target module**: `src/sim/m25.js` (13 exported constants and all 10 exported functions: `worldToFlowCell`, `initM25State`, `initM25MassLedgers`, `buildM25Passability`, `markAllM25FlowDirty`, `requestM25FlowGoal`, `stepM25FlowField`, `sampleM25Flow`, `serializeM25`, `restoreM25`)
- **Date**: 2026-12-11
- **Spec file**: `docs/reviews/2026-12-11-cleanroom-m25/spec.md`
- **Inputs file**: `docs/reviews/2026-12-11-cleanroom-m25/inputs.mjs`
- **Raw differences**: `docs/reviews/2026-12-11-cleanroom-m25/differences.json`
- **Comparison runner**: `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25/compare.mjs`

---

## 1. Status

- **Spec SHA-256** (verified against `spec.sha256`): `1c2aa212976a07cda13622b74a5ba523b1136af2d97ec2747f8593cbb4f34911`
- **Step 1 — Held-out oracle on old code (`node tests/m25_a50a.test.mjs`)**: **PASS** (`ALL_M25_A50A_TESTS_PASS (4/4)`).
- **Step 4 — Old vs Old self-check**: **PASS** (`0` differences across all `306` inputs; `0` thrown exceptions).
- **Step 4 — Differential comparison (`old` vs `build_1`, `build_2`, `build_3`)**: **PASS** (`306/306` exact matches on `build_1`, `306/306` on `build_2`, `306/306` on `build_3`; `0` constant diffs; `Object.getPrototypeOf(keyToSlot) === null` verified across old and all 3 builds; `0` thrown exceptions).
- **Step 4 — Held-out oracle on rebuilds**: Not run directly against `tests/m25_a50a.test.mjs` via repo patching because the standalone rebuilds intentionally omit the `../catalog.js` import (`GAME` defaults are inlined per standalone cleanroom build convention).
- **Step 5 — Clean-room token check**: **NOTE (coincidental generic identifiers)** — Distinctive old-code tokens `DIR_QX` and `TRACE_CARVE_FRAC` (plus supplementary `DIR_QY`) had `0` hits across all 3 builds. Two generic descriptive names from the explorer list (`createFlowSlot` in `build_1`/`build_2`, and `PASS_BRIDGE` in `build_2`) appeared independently as natural names for the spec concepts "allocate a new slot" and "Bridge passable" (neither token appeared in `spec.md`). Clean-room status is `"by instruction, self-reported"`.

---

## 2. Counts

| Metric | Count |
|---|---:|
| Total deterministic inputs (`inputs.mjs`) | 306 |
| Independent rebuilds compared | 3 (`build_1`, `build_2`, `build_3`) |
| Total `(input, build)` comparisons executed | 918 |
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

All 306 inputs across all 10 exported functions (`worldToFlowCell`: 60, `initM25State`: 22, `initM25MassLedgers`: 33, `buildM25Passability`: 26, `markAllM25FlowDirty`: 14, `requestM25FlowGoal`: 32, `stepM25FlowField`: 39, `sampleM25Flow`: 28, `serializeM25`: 16, `restoreM25`: 36) produced identical return values, TypedArray contents (`traceMu`, `trace0Mu`, `rockMassMu`, `passMask`, `dirs`, `dists`, `queue`), and mutated node/state fields across `old`, `build_1`, `build_2`, and `build_3`.

---

## 4. Clean room

- **Clean-room status**: `"by instruction, self-reported"`
- **Builder tool-call audit summary**: Every builder (`build_1`, `build_2`, `build_3`) self-reported reading only `ORIGINAL_REQUEST.md` and `docs/reviews/2026-12-11-cleanroom-m25/spec.md`, writing only its own `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25/build_N.mjs`, and running an inline Node self-check on its own build (zero reads of `src/`, `tests/`, other builds, or web tools). Transcripts were not independently inspected by this step.
- **Step 5 distinctive old-code token search**:

| Token | Old code (`src/sim/m25.js`) | `build_1.mjs` | `build_2.mjs` | `build_3.mjs` | Notes |
|---|---:|---:|---:|---:|---|
| `DIR_QX` | 2 (L31, L314) | 0 | 0 | 0 | Clean (0 hits in rebuilds). |
| `TRACE_CARVE_FRAC` | 2 (L34, L115) | 0 | 0 | 0 | Clean (0 hits in rebuilds). |
| `createFlowSlot` | 2 (L45, L252) | 2 | 2 | 0 | Generic helper name independently chosen from spec ("allocate a new slot"); absent from `spec.md`. |
| `PASS_BRIDGE` | 4 (L23, L180, L181, L290) | 0 | 4 | 0 | Generic bitmask constant name independently chosen from spec ("Bridge passable"); absent from `spec.md`. |
| `DIR_QY` *(supplementary)* | 2 (L32, L315) | 0 | 0 | 0 | Clean (0 hits in rebuilds). |

---

## 5. Limits

- **Platform not tested**: All runs executed in Linux Node.js (V8); browser runtime and full `NMBEngine` / `catalog.js` live-flag mutation (`GAME.m25` toggled at runtime) were not exercised in the standalone rebuilds.
- **All builds share one spec**: `build_1`, `build_2`, and `build_3` were all implemented from the same frozen `spec.md` (`sha256: 1c2aa212976a07cda13622b74a5ba523b1136af2d97ec2747f8593cbb4f34911`). Any flaw faithfully described in `spec.md` (for example, `buildM25Passability` always reporting `changed = true` when bridges exist) is replicated by all builds and does not surface as a diff.
- **Inputs come from the same spec**: `inputs.mjs` (306 cases) was authored from `spec.md` rather than from live save files or gameplay replays.

---

## 6. Choices

1. **Keep the old code unchanged** *(recommended)*: Zero differences were found across all 306 inputs and 3 independent cleanroom rebuilds, and the held-out oracle `tests/m25_a50a.test.mjs` passes 4/4. No defect in `src/sim/m25.js` pure core was identified.
