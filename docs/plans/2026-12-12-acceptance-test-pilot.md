# Plan: locked acceptance tests per feature (pilot)

Status: approved by the Administrator, 2026-12-12 ("yes to all recommendations"). Scope: this repo only (pilot).

## Defect
Agents reported features as live that had no code. A green check run does not prove that a feature exists, and a feature claim in prose cannot be checked.

## Design
1. **One test per feature, written first.** For each new feature request, an agent writes `tests/acceptance/<feature-id>.js` from the request alone, before the feature code. The test drives the real game (`index.html`) through the existing scenario runner (`tests/hardening/run.py`, the same browser and `BROWSER_ARGS`) and asserts what a player sees or what the game state holds.
2. **Locked.** `tools/check.py` fails a change that edits a file in `tests/acceptance/` and a game file in the same pull request, unless the pull request has the label `acceptance-change` (set by the Administrator). So the agent that builds a feature cannot weaken its test.
3. **"Done" names its test.** A line that a change adds to `docs/status/*.md` and that claims a feature is done (words such as done, merged, deployed, live, shipped, or a check mark) must name its test (`test: tests/acceptance/<feature-id>.js`). Old lines are never checked (decided by the Administrator 2026-12-12: keep the word check). `tools/check.py --lint` fails a done row with no test name or with a test file that does not exist. CI runs every acceptance test in the smoke lane, so a done row with a failing test fails CI.
4. **Planted fake.** `tools/check.py --test` holds an invented status row that claims a feature whose test fails. The self-test passes only if the check reports that row. This proves the check works on every run.

## Not in scope
- No retrofit of old features. The pilot covers the next 3 new features.
- No verifier agent (decided 2026-12-12). The only claim parsing is the word check on added status lines in item 3.

## Proof that it works
- The planted fake fails as expected in CI.
- Each of the 3 pilot features: its test fails before the feature code exists and passes after.

## Cost
About 2 hours to build (lint rule, lock rule, runner hook, self-test). About 15 minutes more per feature. Exit: after 3 features, keep it, extend it to the fleet, or remove it.
