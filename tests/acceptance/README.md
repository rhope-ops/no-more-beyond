# Acceptance tests

One test per feature, named `<feature-id>.js`. Write it from the request, before the feature code.

- It drives the real game through `tests/hardening/run.py --dir tests/acceptance --scenario <feature-id>.js` (same server and `BROWSER_ARGS`; same scenario format as `tests/hardening/*.js`). It asserts what a player sees or what the game state holds.
- `python3 tools/check.py` runs every `*.js` here when a game file, a file in this folder or a `docs/status/` file changes.
- Each file needs a real `check(` call or `pass: true` (comments and strings do not count).
- Lock: a change that edits a file here and a game file together fails, unless the Administrator sets `NMB_ACCEPTANCE_CHANGE=1` (CI wiring from the PR label `acceptance-change` is pending). Game files here include `v2.html`, `src/`, `tests/scenarios/common.js`, `tests/hardening/projectile_fixture.js` and `tests/hardening/run.py`. The README is not locked.
- Page: a test loads `index.html`. For the live game (`v2.html`, `src/`), make the first line `// page: v2.html`.
- A done line may say `test: none (<reason>)` for non-feature work (docs, tooling).
- Status rows: a line ADDED to `docs/status/*.md` that holds done, merged, deployed, live, shipped, complete(d), finished, released, landed (whole word, any case), a check mark or `[x]` must hold `test: tests/acceptance/<feature-id>.js`, and that file must exist. Old lines are not checked.

Plan: `docs/plans/2026-12-12-acceptance-test-pilot.md`.
