# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

Open workstreams (2026-11-19): menus, music, node-field, owner-name, weapon-picks.

Open (2026-11-19):
- Kit conversion follow-up (D4): a pull request that deletes `tools/pii_guard.py`, `tools/bloat_check.py`, `tools/log_check.py`, `tools/timeline.py` and the dead body of `tools/git-hooks/pre-push` (after its hand-off to the kit hook), and updates the two old timings in `.check.state.json` (`pii-guard-all`, `session-checkin`).
