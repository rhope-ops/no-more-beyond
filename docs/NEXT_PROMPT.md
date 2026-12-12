# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

**Current hand-off (2026-12-11 21:00 CST): read `docs/reviews/2026-12-12-handoff.md` first.** It holds the rules for this work, every decision of the Maintainer with its scope, the plan order, open PRs (#96, #97, #98), artifact links, known misses, the open question and the exact next steps.

Update 2026-12-12 05:55 CST: the lag fix is merged (PR #102, 66dcd44) and the game artifact is republished (version 1797076477-8ea3; bundle e2e M1 all PASS, M2.5 63/63). The coordinator session "NMB · Lag fix and probe look · 2026-12-12" runs 2 child sessions: Visual lane (Blend look, then S4; its UI PRs wait for the Maintainer's yes on before/after screenshots) and Sim lane (S2, S5, S6, M6/M7, Phase C C1–C6, probe scale stage). Each lane keeps `docs/status/m25-expansion.md` current. Stale NMB sessions of 2026-12-11 are archived; PR #98 (status docs of the archived Lanes D/E session) is still open and has no owner.

Open workstreams: m25-expansion (`docs/status/m25-expansion.md`, plan `docs/tasks/cc-m25-wire-stubs.md`), code-size-debt, menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 and package mode are on main (PR #67, PR #68). A fresh checkout, or one that pulls PR #68 or later, needs `scripts/check.sh --kit-install` before the checks and the next push (the SessionStart hook does it in Claude Code; a plain git client does not). Until then `scripts/check.sh` shows `FAIL  kit package`, and the lint of `tools/check.py` also reports broken links to the missing kit scripts.
