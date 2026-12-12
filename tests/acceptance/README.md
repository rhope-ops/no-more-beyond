# Acceptance tests

One test per feature, named `<feature-id>.js`. Write it from the request, before the feature code.

- It drives the real game through `tests/hardening/run.py --dir tests/acceptance --scenario <feature-id>.js` (same server and `BROWSER_ARGS`; same scenario format as `tests/hardening/*.js`). It asserts what a player sees or what the game state holds.
- `python3 tools/check.py` runs every `*.js` here when a game file or this folder changes.
- Lock: a change that edits a file here and a game file together fails, unless the PR has the label `acceptance-change`.
- A `docs/status/*.md` row marked `[done]` must hold `test: tests/acceptance/<feature-id>.js`, and that file must exist.

Plan: `docs/plans/2026-12-12-acceptance-test-pilot.md`.
