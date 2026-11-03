# Nov 2 design-decision review checks

Status: **static documentation checks PASS; runtime smoke BLOCKED; review gate not passed**.

## Scope and source
- Existing branch `gpt/design-decisions-nov2`, draft PR #12.
- Latest integrated main: `e6253523069267eaf2c24ff999466452a999a351`.
- Exact remote main/branch file snapshots read through GitHub connector; no obsolete checkout used.
- Two-parent integration preserves main's full tree, including Claude music/archive changes, with seven Markdown paths overlaid for this PR. No game/card/editor changes relative to current main.
- Semantic overlaps in design/changelog reviewed: retain main music changes and branch decisions. Latest NULL timing 14:50 approved, old conflict resolved. Runtime `GAME.music.bossApproachAt` still 895 requires separate Claude implementation.

## Checks
- Git whitespace check on staged current Markdown snapshots: PASS.
- Scope: seven Markdown paths only, PASS.
- Grouped current inventory has each stable ID #1–50 exactly once; historical duplicate tables intentionally retained, PASS.
- NULL timing consistent in current design/inventory/music specification: 14:50, PASS.
- Latest linked-pair rules retain vulnerability/no protected stage; single-body health/ownership consequences explicitly OPEN, PASS.
- Main ancestry and fast-forward update checked before ref write; no force/rebase/amend.
- Local evidence represents exact remote-snapshot docs, not an executable full-repository checkout.

## Runtime blocker
- `git clone` current private branch via shell failed: no GitHub credentials. Connector access still works.
- Python Playwright is absent; existing Node Playwright package has no installed Chromium executable; no system Chromium/Chrome found.
- Attempted Playwright dependency installation was rejected by automatic approval review under the user's ask-before-install rule. It was not retried or bypassed.
- `python tools/smoke.py`: **NOT RUN / BLOCKED**, no SMOKE PASS claim.
- Equivalence and bench: not required for docs-only changes, not run. No performance claim.
- Requested artillery movement/SLC/SWP build matrix and interceptor processing/FPS profiling: **PENDING**, redesign not implemented; these are separate engineering/balance tasks.

## Review preparation
PR description prepared with decisions, remaining questions, runtime mismatch and honest checks. Keep PR draft until branch-current smoke passes. User authorization for a cloud test-dependency/browser install or a credentialed existing test runner is needed to complete smoke; no installation on user's PC occurred.

## Remaining design questions
Two-body Hierarch health/shield pools, one-body death, inter-Hierarch severance/ownership, shield/relink behavior; other held tuning and editor-owned values. No answers invented during validation.
