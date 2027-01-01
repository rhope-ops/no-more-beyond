# M2.5 expansion
- Resting since 2026-12-12; the Westerlund work came first. The M2.5 flag is off in the playable game.
- Spec: `docs/specs/von-neumann-m2-5-expansion-spec.md`. Plan: `docs/tasks/cc-m25-wire-stubs.md`. What works and what is a stub: `docs/reviews/2026-12-11-truth-audit.md`.
- Two known balance failures: A45 (60-input bot +3.11 %, limit 3 %) and parity smoke `--m25` (17 of 20). Both belong to the probe scale stage.
- Open: lag of the game (`docs/reviews/2026-12-12-lag-report/README.md`), S2 player core, the open rows of `tests/m25_visual_e2e.py`.
- Next command: `python3 tests/m25_visual_e2e.py --target server`.
- The old text of this file: `docs/handoff-history.md`, "Status files shortened on 2026-12-28".
