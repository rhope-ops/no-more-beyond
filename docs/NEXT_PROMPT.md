# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

Open workstreams (2026-12-11): m25-expansion (`feat/m25-expansion`, paused cleanly after M1/M3 5/5 PASS & M2 24/24 PASS; resume at `docs/status/m25-expansion.md`), code-size-debt, menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 and package mode are on main (PR #67, PR #68). A fresh checkout, or one that pulls PR #68 or later, needs `scripts/check.sh --kit-install` before the checks and the next push (the SessionStart hook does it in Claude Code; a plain git client does not). Until then `scripts/check.sh` shows `FAIL  kit package`, and the lint of `tools/check.py` also reports broken links to the missing kit scripts.
