# Cleanroom Report: `src/sim/m25_coop_avatar.js`

Date: 2026-12-11
Module: `src/sim/m25_coop_avatar.js`
Comparison artifact: `docs/reviews/2026-12-11-cleanroom-m25_coop_avatar/differences.json`

## 1. Status

- **Spec SHA-256** (`docs/reviews/2026-12-11-cleanroom-m25_coop_avatar/spec.sha256`):
  `77b4b1ba38c4d387a913953bc95ad945a6b5cbd0ee0e8772a728afd2e1b09208  spec.md` (`sha256sum -c spec.sha256` -> `spec.md: OK`)
- **Old-vs-old determinism check**: `0` differences across all `395` inputs (`node /home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_coop_avatar/compare.mjs`).
- **Differential comparison check**: Ran `old` (`src/sim/m25_coop_avatar.js`) vs `build_1.mjs`, `build_2.mjs`, and `build_3.mjs` on all `395` inputs plus all `7` exported constants (exact equality with `-0` normalized to `0` and `NaN === NaN`, checking return value, thrown exception, and mutated state). Result: `0` differences across all 3 builds.
- **Held-out oracle test**: `node tests/m25_a51.test.mjs` -> `ALL_M25_A51_TESTS_PASS (4/4)`.

## 2. Counts

- **Inputs**: `395` (across all `14` exported functions) + `7` exported constants
- **Independent builds**: `3` (`build_1.mjs`, `build_2.mjs`, `build_3.mjs`)
- **Total differences**: `0` (`build_1`: `0`, `build_2`: `0`, `build_3`: `0`)
  - `old code leaks or is wrong`: `0`
  - `a build leaks or is wrong`: `0`
  - `only the label or format differs`: `0`
  - `a build does more than the contract`: `0`

## 3. Differences

| id | input | old output | new output | build | group | real input reaches it | reproduced by hand |
|---|---|---|---|---|---|---|---|
| *(none)* | — | — | — | — | — | — | — |

## 4. Clean room

- **Clean room status**: `by instruction, self-reported`
- **Builder tool-call audit summary**: Each of the 3 cleanroom builders self-reported reading only `.agents/teamwork/ORIGINAL_REQUEST.md` and `docs/reviews/2026-12-11-cleanroom-m25_coop_avatar/spec.md`, writing only its assigned `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_coop_avatar/build_N.mjs`, and running an inline self-check on its own build without reading `src/sim/m25_coop_avatar.js` or `tests/m25_a51.test.mjs`.
- **Distinctive old-code token search**:

| Token | Source | `src/sim/m25_coop_avatar.js` | `spec.md` | `build_1.mjs` | `build_2.mjs` | `build_3.mjs` | Notes |
|---|---|---|---|---|---|---|---|
| `AV_ROLE_W` | Handoff Step-5 list | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `AV_SUB_W` | Handoff Step-5 list | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `takeNvn` | Handoff Step-5 list | 4 | 5 | 4 | 4 | 4 | Spec leakage: `spec.md` named this intermediate variable verbatim |
| `fidLoss` | Handoff Step-5 list | 2 | 2 | 2 | 2 | 2 | Spec leakage: `spec.md` named this intermediate variable verbatim |

- **Token check assessment**: Both non-spec internal tokens (`AV_ROLE_W`, `AV_SUB_W`) appear in `src/sim/m25_coop_avatar.js` and in `0` of `build_1.mjs`, `build_2.mjs`, `build_3.mjs`. The tokens `takeNvn` and `fidLoss` appeared in builds solely because the Step-2 `spec.md` leaked those local variable names.

## 5. Limits

- **Platform not tested**: All runs executed in Node.js on Linux x86_64; browser JS engines (Safari/WebKit, Firefox/SpiderMonkey) and WebGL/DOM runtime integration were not tested here.
- **Shared specification**: All 3 builds were written from the same `spec.md` (`77b4b1ba...`). Any defect or omission present in `spec.md` itself would not be surfaced by comparing builds against `old`.
- **Inputs from the same specification**: All `395` inputs in `inputs.mjs` were derived from `spec.md`; behaviors outside the documented contract or cross-module integration invariants are not exercised by this harness.

## 6. Choices

1. **Keep the old code unchanged** (recommended): `0` differences were found across `395` inputs × `3` independent builds (`1,185` comparisons), `0` old-code bugs were found, and the held-out oracle `tests/m25_a51.test.mjs` passes `4/4`.
