# Handoff: No More Beyond

Status lives in `docs/status/`, one file per open workstream; read them as `.claude/skills/handoff/PROJECT.md` says. Queue: `docs/tasks/master-plan.md`. Branches not on main: `python3 tools/branches.py`.

Open workstreams (2026-11-19): menus, music, node-field, owner-name, weapon-picks.

Kit (2026-11-25): kit 11.1.0 sync on branch `claude/kit-11.1.0-sync` (lane C; the fleet coordinator merges); then package mode on branch `claude/kit-package-mode` (lane C). In package mode a fresh checkout needs `scripts/check.sh --kit-install` before the checks (the SessionStart hook does it).
