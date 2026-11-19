# No More Beyond: agent instructions

- Repo: rhope-ops/no-more-beyond
- Purpose: No More Beyond, a browser game (static site), with its tools, design docs, art, audio and claude.ai artifacts.
- Owner: the Administrator
- Time zone: America/Chicago
- Tier: full
- Short name: NMB

## Commands

- Build: none (static site, no build step; `index.html` defines load order).
- Test: `scripts/check.sh` (full lane) and `scripts/check.sh --fast` (fast lane); what each runs: the header of `scripts/check.sh`. This project's own tests: `scripts/check.local.sh` (it runs `python3 tools/check.py`, which picks smoke, equiv and bench from the diff).
- Lint: `python3 tools/check.py --lint`.
- Production data: not set yet (until it is set, agents treat every data target as production).

## Project rules

- Game and tool rules (the Administrator, Nov 7 to 2026-11-10): before game code, tool, design, art, audio, card or music work, follow `.claude/skills/nmb-rules/SKILL.md`.
- Sessions (the Administrator, Nov 8; 2026-11-13): each session merges its own work to main through a pull request and republishes each changed artifact; a deploy and a design, art or audio change wait for the Administrator's yes; steps and artifacts: `.claude/skills/deliver/PROJECT.md`.
- Agents (the Administrator, Nov 7; 2026-11-10): lanes, the `nmb-worker`, `nmb-scout` and `nmb-reviewer` agents and model routing: `.claude/skills/delegate/PROJECT.md`.
- Status (the Administrator, Nov 8): one file per open workstream in `docs/status/`; start, resume and handoff steps: `.claude/skills/handoff/PROJECT.md`.
- No GitHub Actions (the Administrator, 2026-11-15): the repo is private, so the local check run and the fresh review are the proof for a merge; add no workflow.
- Guard files (the Administrator, 2026-11-13): `docs/claude-context.md` and `tools/git-hooks/` are instruction and guard files too.
- Writing (the Administrator, Nov 8): chat replies, summaries, PR descriptions and handoff notes for the Administrator follow the Administrator's personal preferences (ASD-STE100 Simplified Technical English; project names such as BMR, NVN, git and branch stay as technical names); repo docs, code comments and in-game text keep their own rules.
