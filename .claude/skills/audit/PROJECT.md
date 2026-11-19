# Audit: what No More Beyond adds

Read with `.claude/skills/audit/SKILL.md`; this file wins over it (AGENTS.md "Kit files"). From the old AGENTS.md "Bloat, drift and assumptions" and `.claude/bloat-audit.md` (the Administrator, 2026-11-13), moved by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md).

- When: every 14 days or 30 commits to main, whichever comes first; before a release; and when a timed operation is 25% slower than its baseline (the Administrator 1A, 2026-11-13; per-repo values in `.check`: `audit-every-commits: 30`, and the `max_slowdown` of each timing in `.check.state.json`). Report each number before and after.
- Report: write the dated bloat-audit summary under `docs/audit/` (`.claude/skills/handoff/PROJECT.md` "Handoff"), not under docs/reviews/.
