# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

**Current hand-off (2026-12-11 21:00 CST): read `docs/reviews/2026-12-12-handoff.md` first.** It holds the rules for this work, every decision of the Maintainer with its scope, the plan order, open PRs (#96, #97, #98), artifact links, known misses, the open question and the exact next steps.

Update 2026-12-12 07:33 CST: merged #102 (lag fix), #106/#107 (reload: at most 1 window and 1 card draft), #108 (Esc menu). Game artifact 1797082329-15c3. The coordinator "NMB · Lag fix and probe look · 2026-12-12" runs the Visual lane (Blend #104 approved, then S4) and the Sim lane (S2 #105, S5, S6 with R44 option A, M6/M7, Phase C, PR #98). Decisions: `docs/DECISIONS.md` (no phone work). Status: `docs/status/m25-expansion.md`.

Open workstreams: m25-expansion (`docs/status/m25-expansion.md`, plan `docs/tasks/cc-m25-wire-stubs.md`), code-size-debt, menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 and package mode are on main (PR #67, PR #68). A fresh checkout, or one that pulls PR #68 or later, needs `scripts/check.sh --kit-install` before the checks and the next push (the SessionStart hook does it in Claude Code; a plain git client does not). Until then `scripts/check.sh` shows `FAIL  kit package`, and the lint of `tools/check.py` also reports broken links to the missing kit scripts.
