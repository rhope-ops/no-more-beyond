# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

**Current hand-off (2026-12-11 21:00 CST): read `docs/reviews/2026-12-12-handoff.md` first.** It holds the rules for this work, every decision of the Maintainer with its scope, the plan order, open PRs (#96, #97, #98), artifact links, known misses, the open question and the exact next steps.

Update 2026-12-12 08:00 CST: merged #102, #106/#107, #108 (Esc menu), #104 (Blend recolor), #111 (M2.5 off in the live game; old M2.5 saves are backed up). Game artifact 1797083432-9456. Order and visual gate: `docs/DECISIONS.md` 2026-12-12 "Work order after M2.5". The coordinator "NMB · Lag fix and probe look · 2026-12-12" runs the Sim lane (S2 #105, #98, S5, S6) and the Visual lane (replay #109, then the probe rebuild to match the preview; it waits for the Maintainer's yes). Status: `docs/status/m25-expansion.md`.

Open workstreams: m25-expansion (`docs/status/m25-expansion.md`, plan `docs/tasks/cc-m25-wire-stubs.md`), code-size-debt, menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 and package mode are on main (PR #67, PR #68). A fresh checkout, or one that pulls PR #68 or later, needs `scripts/check.sh --kit-install` before the checks and the next push (the SessionStart hook does it in Claude Code; a plain git client does not). Until then `scripts/check.sh` shows `FAIL  kit package`, and the lint of `tools/check.py` also reports broken links to the missing kit scripts.
