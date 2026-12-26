# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

**Westerlund (2026-12-25): read `docs/reviews/2026-12-25-westerlund-handoff.md` first** (goal, state, next steps, what not to do). PR #156 is merged. The Union plan (`docs/tasks/westerlund-union.md`) is built from new game to first reward, `previews/westerlund/far-union.html`, on PR #157. **The fight is in real 3D now. The Maintainer changes the rules of movement (interview open): moves, dodge, jump, flee, thrust and heat wait for the answers. Since 7:44 PM all development is stopped until they have seen short films of the new ideas (decisions, "Facing, arcs and shields").**

**Older hand-off (2026-12-12 09:00 CST, to Antigravity): read `docs/reviews/2026-12-12-antigravity-handoff/README.md` and its `LESSONS.md` first.** They hold the state at the stop, open PRs (#119 first), the work order, the rebuild and publish steps, the rules and the lessons. The older hand-off `docs/reviews/2026-12-12-handoff.md` is background only.

Update 2026-12-12 08:00 CST: merged #102, #106/#107, #108 (Esc menu), #104 (Blend recolor), #111 (M2.5 off in the live game; old M2.5 saves are backed up). Game artifact 1797083432-9456. Order and visual gate: `docs/DECISIONS.md` 2026-12-12 "Work order after M2.5". The coordinator "NMB · Lag fix and probe look · 2026-12-12" runs the Sim lane (S2 #105, #98, S5, S6) and the Visual lane (replay #109, then the probe rebuild to match the preview; it waits for the Maintainer's yes). Status: `docs/status/m25-expansion.md`.

Open workstreams: m25-expansion (`docs/status/m25-expansion.md`, plan `docs/tasks/cc-m25-wire-stubs.md`), code-size-debt, menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 and package mode are on main (PR #67, PR #68). A fresh checkout, or one that pulls PR #68 or later, needs `scripts/check.sh --kit-install` before the checks and the next push (the SessionStart hook does it in Claude Code; a plain git client does not). Until then `scripts/check.sh` shows `FAIL  kit package`, and the lint of `tools/check.py` also reports broken links to the missing kit scripts.
