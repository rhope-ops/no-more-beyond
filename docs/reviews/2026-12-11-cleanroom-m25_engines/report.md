# Cleanroom Report: `src/sim/m25_engines.js`

Date: 2026-12-11
Module: `src/sim/m25_engines.js`
Comparison artifact: `docs/reviews/2026-12-11-cleanroom-m25_engines/differences.json`

## 1. Status

- **Spec SHA-256** (`docs/reviews/2026-12-11-cleanroom-m25_engines/spec.sha256`):
  `339721477d470d5a160bce02e816e6da501d09e782be81e52ea1e23b89362c53  spec.md` (`sha256sum -c spec.sha256` -> `spec.md: OK`)
- **Old-vs-old determinism check**: `0` differences across all `426` inputs (`node /home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_engines/compare.mjs`).
- **Differential comparison check**: Ran `old` (`src/sim/m25_engines.js`) vs `build_1.mjs`, `build_2.mjs`, and `build_3.mjs` on all `426` inputs plus all `9` exported constants (exact equality with `-0` normalized to `0` and `NaN === NaN`, checking return value, thrown exception, and mutated state). Result: `156` differences total (`build_1`: `52`, `build_2`: `52`, `build_3`: `52`), **100% of which** are the imported `M25_VERSION` constant label (`1` in `old` vs `"2.5.0"` in `build_1`/`build_2` and `"m2.5"` in `build_3`). Zero behavioral or logic differences across all 426 inputs and all 17 functions.
- **Held-out oracle test**: `node tests/m25_a52.test.mjs` -> `ALL_M25_A52_TESTS_PASS (5/5)`.

## 2. Counts

- **Inputs**: `426` (across all `17` exported functions) + `9` exported constants
- **Independent builds**: `3` (`build_1.mjs`, `build_2.mjs`, `build_3.mjs`)
- **Total differences**: `156` (`build_1`: `52`, `build_2`: `52`, `build_3`: `52`)
  - `old code leaks or is wrong`: `0`
  - `a build leaks or is wrong`: `0`
  - `only the label or format differs`: `156`
  - `a build does more than the contract`: `0`

## 3. Differences

*Root cause of all 156 rows*: `spec.md` listed `M25_VERSION` as an external import from `./m25.js` without specifying its concrete literal value (`1`). Because standalone builds cannot import `./m25.js`, `build_1` and `build_2` defined `M25_VERSION = "2.5.0"` and `build_3` defined `M25_VERSION = "m2.5"`. All replay recording, capping, validation, and version-mismatch detection logic matched `old` with zero behavioral differences.

| id | input | old output | new output | build | group | real input reaches it | reproduced by hand |
|---|---|---|---|---|---|---|---|
| `rec_create_default` | `createReplayRecorder(99)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_muts` | `createReplayRecorder(99, ["TIDAL","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_neg_null` | `createReplayRecorder(-5, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_nan_str` | `createReplayRecorder("__NaN__", "TIDAL")` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_overflow` | `createReplayRecorder(4294967297, [])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_float_truncate` | `recordReplayInput("$RECORDER", 12.9, 3.7, 0.5, 0.25)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_defaults` | `recordReplayInput("$RECORDER", 1, 2)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_int32_overflow_nan` | `recordReplayInput("$RECORDER", 2147483648, "__NaN__", "raw", null)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_1999_ok` | `recordReplayInput("$RECORDER", 2000, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_2000_reject` | `recordReplayInput("$RECORDER", 2001, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_obj` | `validateReplayPayload({"inputs":[],"m25Version":"old","seed":10})` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_json` | `validateReplayPayload("{\"m25Version\":-1,\"seed\":10,\"inputs\":[]}")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_json` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_obj` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_exact_25600_str` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_2000_inputs_ok` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_010` | `createReplayRecorder(3366004636, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_011` | `recordReplayInput("$RECORDER", 45610.70500025526, 29.02857858221978, -0.5, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_012` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_027` | `createReplayRecorder(234474663, ["ZEN","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_028` | `recordReplayInput("$RECORDER", 42064.2551393481, 19.3763543991372, -0.5, null)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_029` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_044` | `createReplayRecorder(878464608, ["SANDBOX","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_045` | `recordReplayInput("$RECORDER", 1745.9898758679628, 21.057906416244805, "tag", 0.` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_061` | `createReplayRecorder(2866006205, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_062` | `recordReplayInput("$RECORDER", 91365.85574110504, 33.29555485397577, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_063` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_078` | `createReplayRecorder(4308241457, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_079` | `recordReplayInput("$RECORDER", 74255.12957535684, 15.976410252042115, -0.5, 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_095` | `createReplayRecorder(1748566675, ["BOMB","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_096` | `recordReplayInput("$RECORDER", 28037.482269038446, 2.359067192301154, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_097` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_112` | `createReplayRecorder(3857036724, ["TIDAL","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_113` | `recordReplayInput("$RECORDER", 61913.68648901116, 30.272580767050385, 0, 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_114` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_129` | `createReplayRecorder(3423973238, ["PANTHEON","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_130` | `recordReplayInput("$RECORDER", 57454.43763451185, 37.86544951610267, "tag", 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_146` | `createReplayRecorder(1338403968, ["BOMB","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_147` | `recordReplayInput("$RECORDER", 65920.93313685618, 23.489921069703996, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_148` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_163` | `createReplayRecorder(4605205223, ["ARCH","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_164` | `recordReplayInput("$RECORDER", 82153.11189985368, 9.587100851349533, 1, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_165` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_180` | `createReplayRecorder(4951686513, ["BOMB","BOMB"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_181` | `recordReplayInput("$RECORDER", 81142.24813994952, 31.414905367419124, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_182` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_197` | `createReplayRecorder(1169986531, ["SANDBOX","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_198` | `recordReplayInput("$RECORDER", 17677.95950770378, 18.70091112330556, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_199` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_214` | `createReplayRecorder(3568242329, ["TIDAL","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_215` | `recordReplayInput("$RECORDER", 55016.205945657566, -0.8680037502199411, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_216` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_1` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_default` | `createReplayRecorder(99)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_muts` | `createReplayRecorder(99, ["TIDAL","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_neg_null` | `createReplayRecorder(-5, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_nan_str` | `createReplayRecorder("__NaN__", "TIDAL")` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_overflow` | `createReplayRecorder(4294967297, [])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_float_truncate` | `recordReplayInput("$RECORDER", 12.9, 3.7, 0.5, 0.25)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_defaults` | `recordReplayInput("$RECORDER", 1, 2)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_int32_overflow_nan` | `recordReplayInput("$RECORDER", 2147483648, "__NaN__", "raw", null)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_1999_ok` | `recordReplayInput("$RECORDER", 2000, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_2000_reject` | `recordReplayInput("$RECORDER", 2001, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_obj` | `validateReplayPayload({"inputs":[],"m25Version":"old","seed":10})` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_json` | `validateReplayPayload("{\"m25Version\":-1,\"seed\":10,\"inputs\":[]}")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_json` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_obj` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_exact_25600_str` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_2000_inputs_ok` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_010` | `createReplayRecorder(3366004636, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_011` | `recordReplayInput("$RECORDER", 45610.70500025526, 29.02857858221978, -0.5, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_012` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_027` | `createReplayRecorder(234474663, ["ZEN","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_028` | `recordReplayInput("$RECORDER", 42064.2551393481, 19.3763543991372, -0.5, null)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_029` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_044` | `createReplayRecorder(878464608, ["SANDBOX","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_045` | `recordReplayInput("$RECORDER", 1745.9898758679628, 21.057906416244805, "tag", 0.` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_061` | `createReplayRecorder(2866006205, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_062` | `recordReplayInput("$RECORDER", 91365.85574110504, 33.29555485397577, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_063` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_078` | `createReplayRecorder(4308241457, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_079` | `recordReplayInput("$RECORDER", 74255.12957535684, 15.976410252042115, -0.5, 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_095` | `createReplayRecorder(1748566675, ["BOMB","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_096` | `recordReplayInput("$RECORDER", 28037.482269038446, 2.359067192301154, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_097` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_112` | `createReplayRecorder(3857036724, ["TIDAL","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_113` | `recordReplayInput("$RECORDER", 61913.68648901116, 30.272580767050385, 0, 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_114` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_129` | `createReplayRecorder(3423973238, ["PANTHEON","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_130` | `recordReplayInput("$RECORDER", 57454.43763451185, 37.86544951610267, "tag", 42)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_146` | `createReplayRecorder(1338403968, ["BOMB","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_147` | `recordReplayInput("$RECORDER", 65920.93313685618, 23.489921069703996, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_148` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_163` | `createReplayRecorder(4605205223, ["ARCH","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_164` | `recordReplayInput("$RECORDER", 82153.11189985368, 9.587100851349533, 1, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_165` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_180` | `createReplayRecorder(4951686513, ["BOMB","BOMB"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_181` | `recordReplayInput("$RECORDER", 81142.24813994952, 31.414905367419124, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_182` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_197` | `createReplayRecorder(1169986531, ["SANDBOX","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_198` | `recordReplayInput("$RECORDER", 17677.95950770378, 18.70091112330556, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_199` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_214` | `createReplayRecorder(3568242329, ["TIDAL","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_215` | `recordReplayInput("$RECORDER", 55016.205945657566, -0.8680037502199411, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_216` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="2.5.0"` | `build_2` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_default` | `createReplayRecorder(99)` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_muts` | `createReplayRecorder(99, ["TIDAL","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_neg_null` | `createReplayRecorder(-5, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_nan_str` | `createReplayRecorder("__NaN__", "TIDAL")` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_create_overflow` | `createReplayRecorder(4294967297, [])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_float_truncate` | `recordReplayInput("$RECORDER", 12.9, 3.7, 0.5, 0.25)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_defaults` | `recordReplayInput("$RECORDER", 1, 2)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_int32_overflow_nan` | `recordReplayInput("$RECORDER", 2147483648, "__NaN__", "raw", null)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_1999_ok` | `recordReplayInput("$RECORDER", 2000, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rec_inp_cap_2000_reject` | `recordReplayInput("$RECORDER", 2001, 1, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_obj` | `validateReplayPayload({"inputs":[],"m25Version":"old","seed":10})` | `$.ret.expected=1` | `$.ret.expected="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_version_mismatch_json` | `validateReplayPayload("{\"m25Version\":-1,\"seed\":10,\"inputs\":[]}")` | `$.ret.expected=1` | `$.ret.expected="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_json` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_valid_obj` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_exact_25600_str` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `val_rep_2000_inputs_ok` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_010` | `createReplayRecorder(3366004636, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_011` | `recordReplayInput("$RECORDER", 45610.70500025526, 29.02857858221978, -0.5, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_012` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_027` | `createReplayRecorder(234474663, ["ZEN","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_028` | `recordReplayInput("$RECORDER", 42064.2551393481, 19.3763543991372, -0.5, null)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_029` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_044` | `createReplayRecorder(878464608, ["SANDBOX","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_045` | `recordReplayInput("$RECORDER", 1745.9898758679628, 21.057906416244805, "tag", 0.` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_061` | `createReplayRecorder(2866006205, null)` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_062` | `recordReplayInput("$RECORDER", 91365.85574110504, 33.29555485397577, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_063` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_078` | `createReplayRecorder(4308241457, ["ARCH","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_079` | `recordReplayInput("$RECORDER", 74255.12957535684, 15.976410252042115, -0.5, 42)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_095` | `createReplayRecorder(1748566675, ["BOMB","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_096` | `recordReplayInput("$RECORDER", 28037.482269038446, 2.359067192301154, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_097` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_112` | `createReplayRecorder(3857036724, ["TIDAL","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_113` | `recordReplayInput("$RECORDER", 61913.68648901116, 30.272580767050385, 0, 42)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_114` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_129` | `createReplayRecorder(3423973238, ["PANTHEON","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_130` | `recordReplayInput("$RECORDER", 57454.43763451185, 37.86544951610267, "tag", 42)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_146` | `createReplayRecorder(1338403968, ["BOMB","ZEN"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_147` | `recordReplayInput("$RECORDER", 65920.93313685618, 23.489921069703996, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_148` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_163` | `createReplayRecorder(4605205223, ["ARCH","PANTHEON"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_164` | `recordReplayInput("$RECORDER", 82153.11189985368, 9.587100851349533, 1, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_165` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_180` | `createReplayRecorder(4951686513, ["BOMB","BOMB"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_181` | `recordReplayInput("$RECORDER", 81142.24813994952, 31.414905367419124, 0, 0.75)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_182` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_197` | `createReplayRecorder(1169986531, ["SANDBOX","TIDAL"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_198` | `recordReplayInput("$RECORDER", 17677.95950770378, 18.70091112330556, null, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_199` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.data.m25Version=1` | `$.ret.data.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_214` | `createReplayRecorder(3568242329, ["TIDAL","SANDBOX"])` | `$.ret.m25Version=1` | `$.ret.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_215` | `recordReplayInput("$RECORDER", 55016.205945657566, -0.8680037502199411, 0, 0)` | `$.state.m25Version=1` | `$.state.m25Version="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |
| `rand_216` | `validateReplayPayload("$REPLAY_PAYLOAD")` | `$.ret.expected=1` | `$.ret.expected="m2.5"` | `build_3` | `only the label or format differs` | `n/a` | `n/a` |

## 4. Clean room

- **Clean room status**: `by instruction, self-reported`
- **Builder tool-call audit summary**: Each of the 3 cleanroom builders self-reported reading only `.agents/teamwork/ORIGINAL_REQUEST.md` and `docs/reviews/2026-12-11-cleanroom-m25_engines/spec.md`, writing only its assigned `/home/antigravity/.gemini/jetski/scratch/cleanroom_tmp/m25_engines/build_N.mjs`, and running an inline self-check on its own build without reading `src/sim/m25_engines.js` or `tests/m25_a52.test.mjs`.
- **Distinctive old-code token search**:

| Token | Source | `src/sim/m25_engines.js` | `spec.md` | `build_1.mjs` | `build_2.mjs` | `build_3.mjs` | Notes |
|---|---|---|---|---|---|---|---|
| `VALID_MUTATORS` | Handoff Step-5 list | 3 | 0 | 3 | 3 | 0 | Natural constant name for mutator Set (0 in spec, 0 in `build_3`) |
| `clampedD` | Handoff Step-5 list | 4 | 4 | 4 | 4 | 4 | Spec leakage: `spec.md` named this intermediate variable verbatim |
| `lambdaT` | Handoff Step-5 list | 2 | 0 | 0 | 2 | 0 | Natural variable name for tier lambda (0 in spec, 0 in `build_1`/`build_3`) |
| `nextHpMult` | Handoff Step-5 list | 2 | 4 | 2 | 4 | 2 | Public return-object property name in `spec.md` contract |
| `bIdx` | Additional private token | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `tIdx` | Additional private token | 7 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `fIdx` | Additional private token | 2 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `lhsKeys` | Additional private token | 3 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |
| `rhsKeys` | Additional private token | 3 | 0 | 0 | 0 | 0 | Clean (0 in spec, 0 in all builds) |

- **Token check assessment**: All 5 genuinely private non-spec internal tokens (`bIdx`, `tIdx`, `fIdx`, `lhsKeys`, `rhsKeys`) appear in `src/sim/m25_engines.js` and in `0` of `build_1.mjs`, `build_2.mjs`, `build_3.mjs`. Of the handoff Step-5 list, `nextHpMult` is part of the public return API, `clampedD` was leaked verbatim in `spec.md`, and `VALID_MUTATORS` / `lambdaT` are generic domain names that appeared in 2 and 1 builds respectively (0 in `build_3` and 0 in `build_1`/`build_3`).

## 5. Limits

- **Platform not tested**: All runs executed in Node.js on Linux x86_64; browser JS engines (Safari/WebKit, Firefox/SpiderMonkey) and WebGL/DOM runtime integration were not tested here.
- **Shared specification**: All 3 builds were written from the same `spec.md` (`33972147...`). Any defect or omission present in `spec.md` itself would not be surfaced by comparing builds against `old`.
- **Inputs from the same specification**: All `426` inputs in `inputs.mjs` were derived from `spec.md`; behaviors outside the documented contract or cross-module integration invariants are not exercised by this harness.

## 6. Choices

1. **Keep the old code unchanged** (recommended): `0` old-code bugs and `0` behavioral differences were found across `426` inputs × `3` independent builds (`1,278` comparisons); all `156` differences are solely the unspecified `M25_VERSION` external constant label (`1` vs `"2.5.0"`/`"m2.5"`), and the held-out oracle `tests/m25_a52.test.mjs` passes `5/5`.
