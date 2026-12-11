# Cleanroom Report: `src/sim/m25_presence.js`

Date: 2026-12-11
Module: `src/sim/m25_presence.js`
Comparison artifact: `docs/reviews/2026-12-11-cleanroom-m25_presence/differences.json`

## 1. Status

- **Spec SHA-256** (`docs/reviews/2026-12-11-cleanroom-m25_presence/spec.sha256`):
  `2389a71444bb7cd3708c25b33013682bba843b9d56e74193c59f4726ac9d26ad  spec.md` (`sha256sum -c spec.sha256` -> `spec.md: OK`)
- **Old-vs-old determinism check**: `0` differences across all `514` inputs (`node /home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_presence/compare.mjs`).
- **Differential comparison check**: Ran `old` (`src/sim/m25_presence.js`) vs `build_1.mjs`, `build_2.mjs`, and `build_3.mjs` on all `514` inputs plus all `9` exported constants (exact equality with `-0` normalized to `0` and `NaN === NaN`, checking return value, thrown exception, and mutated state). Result: `1` difference total (`build_1`: `0`, `build_2`: `1`, `build_3`: `0`).
- **Held-out oracle test**: `node tests/m25_a50c.test.mjs` -> `ALL_M25_A50C_TESTS_PASS (4/4)`.

## 2. Counts

- **Inputs**: `514` (across all `17` exported functions) + `9` exported constants
- **Independent builds**: `3` (`build_1.mjs`, `build_2.mjs`, `build_3.mjs`)
- **Total differences**: `1` (`build_1`: `0`, `build_2`: `1`, `build_3`: `0`)
  - `old code leaks or is wrong`: `0`
  - `a build leaks or is wrong`: `1`
  - `only the label or format differs`: `0`
  - `a build does more than the contract`: `0`

## 3. Differences

| id | input | old output | new output | build | group | real input reaches it | reproduced by hand |
|---|---|---|---|---|---|---|---|
| `m25p_0348_computeUnifiedBandwidth_nan_ping` | `computeUnifiedBandwidth(NaN, true, 0.11, 0, false, false)` | `{ U: NaN, s: 1, A: NaN, lambda: NaN, bFC: 0.35, bAV: 0 }` | `{ U: NaN, s: 1, A: 0, lambda: 0, bFC: 0.35, bAV: 0 }` | `build_2` | `a build leaks or is wrong` | `no` | `yes` |

*Analysis of `m25p_0348_computeUnifiedBandwidth_nan_ping`*: `spec.md` defines `A = 1.0 - min(1.0, U)` and `lambda = (U <= 0.50) ? 0.0 : min(1.0, (U - 0.50) / 0.50)`. In JS, `Math.min(1.0, NaN)` is `NaN` and `NaN <= 0.50` is `false`, so `old`, `build_1`, and `build_3` all return `{ U: NaN, s: 1, A: NaN, lambda: NaN, bFC: 0.35, bAV: 0 }`. `build_2` replaced `Math.min(1.0, U)` with `U < 1.0 ? U : 1.0` and `U <= 0.50 ? 0.0 : ...` with `if (U > 0.50)`, yielding `{ U: NaN, s: 1, A: 0, lambda: 0 }`, which deviates from the contract and is internally contradictory (`A = 0` implies `U >= 1.0`, while `lambda = 0` implies `U <= 0.50`, while `U = NaN`).

## 4. Clean room

- **Clean room status**: `by instruction, self-reported`
- **Builder tool-call audit summary**: Each of the 3 cleanroom builders self-reported reading only `.agents/teamwork/ORIGINAL_REQUEST.md` and `docs/reviews/2026-12-11-cleanroom-m25_presence/spec.md`, writing only its assigned `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_presence/build_N.mjs`, and running an inline self-check on its own build without reading `src/sim/m25_presence.js` or `tests/m25_a50c.test.mjs`.
- **Distinctive old-code token search**:

| Token | Source | `src/sim/m25_presence.js` | `spec.md` | `build_1.mjs` | `build_2.mjs` | `build_3.mjs` | Notes |
|---|---|---|---|---|---|---|---|
| `rimExpand` | Handoff Step-5 list | 2 | 3 | 2 | 3 | 2 | Spec leakage: `spec.md` named this intermediate variable verbatim |
| `clampedFloor` | Handoff Step-5 list | 4 | 5 | 4 | 4 | 4 | Spec leakage: `spec.md` named this intermediate variable verbatim |
| `tmpD` | Handoff Step-5 list | 3 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `srcB` | Handoff Step-5 list | 3 | 3 | 3 | 3 | 5 | Spec leakage: `spec.md` named this intermediate variable verbatim |
| `baseOff` | Additional private token | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `invMax` | Additional private token | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `rCore` | Additional private token | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |

- **Token check assessment**: All 4 non-spec internal tokens (`tmpD`, `baseOff`, `invMax`, `rCore`) appear in `src/sim/m25_presence.js` and in `0` of `build_1.mjs`, `build_2.mjs`, `build_3.mjs`. The tokens `rimExpand`, `clampedFloor`, and `srcB` appeared in builds solely because the Step-2 `spec.md` leaked those local variable names.

## 5. Limits

- **Platform not tested**: All runs executed in Node.js on Linux x86_64; browser JS engines (Safari/WebKit, Firefox/SpiderMonkey) and WebGL/DOM runtime integration were not tested here.
- **Shared specification**: All 3 builds were written from the same `spec.md` (`2389a714...`). Any defect or omission present in `spec.md` itself would not be surfaced by comparing builds against `old`.
- **Inputs from the same specification**: All `514` inputs in `inputs.mjs` were derived from `spec.md`; behaviors outside the documented contract or cross-module integration invariants are not exercised by this harness.

## 6. Choices

1. **Keep the old code unchanged** (recommended): `0` old-code bugs were found across `514` inputs × `3` independent builds (`1,542` comparisons), `build_1` and `build_3` matched `old` with `0` differences, the single `build_2` difference is a `build_2` bug on `NaN`, and the held-out oracle `tests/m25_a50c.test.mjs` passes `4/4`.
