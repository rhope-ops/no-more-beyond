# Personal data: what No More Beyond adds

Read with `.claude/skills/personal-data/SKILL.md`; this file wins over it (AGENTS.md "Kit origin"). From the old AGENTS.md "Personal data", moved by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md). The settings file `.check` replaced `.pii-guard`, and the kit content check (`scripts/check.sh --content`) replaced the old project scanner in tools/ (removed 2026-11-19, D4) in the pre-push hook and the checks.

- This repo uses the minimum tier (no `profile:` line in `.check`); the guard is on since 2026-11-15 (the Administrator; `docs/DECISIONS.md`). A push with no name denylist fails.
- Check the word lists with `scripts/check.sh --status` (count, fingerprint and tier, never names). Never ask for the names in chat or commit them; only the Administrator adds allow or skip entries. Where the denylist lives: `docs/pii-denylist.md`.
