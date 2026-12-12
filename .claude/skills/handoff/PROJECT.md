# Handoff: what No More Beyond adds

Read with `.claude/skills/handoff/SKILL.md`; this file wins over it (AGENTS.md "Kit origin"). Moved word for word from the old CLAUDE.md ("Start every session") and AGENTS.md ("Resume", "Handoff", "Current task") by the kit conversion of 2026-11-19 (record: docs/reviews/2026-11-19-kit-conversion.md); only file pointers changed. docs/NEXT_PROMPT.md is the short index of the files below.

## Start every session
1. Pull `main` and read every file in `docs/status/` (one file per open workstream).
2. Run `python3 tools/branches.py`. For each `AWAITING MERGE OK` or `AWAITING DEPLOY OK` line in `docs/status/`, ask the Administrator that question first. For any other OPEN branch whose work is finished, tell the Administrator and offer to merge it.

## Resume
1. Pull the branch you will work on. Other sessions push too.
2. Read every file in `docs/status/`, then pick from `docs/tasks/master-plan.md` (its queue rules say how). Finish or undo any half-done step named there first.
3. `python3 tools/smoke.py` must pass before you change anything, so you know any later failure is yours. Cloud sessions get Playwright 1.63.0 from the "NMB" environment setup script or, in any other environment, from the SessionStart hook `.claude/hooks/session-start.sh`; by hand: `pip install playwright==1.63.0` and `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` (Chromium build 1243 is preinstalled there).

## Handoff
Evidence: commit a summary (tables, digests, commands) under `docs/audit/`; attach raw JSON/logs over 500 KB to the PR instead. `docs/audit/` is already 29 MB and every session clones it; `check.py` enforces the limit.
Commit what passes before your context or usage runs out; uncommitted work is lost. Status lives in `docs/status/`, one file per open workstream (`<topic>.md`, max 8 lines: what is done, what is half-done, the next command, blockers). Edit only your own file, so parallel sessions do not conflict. When the workstream is merged and nothing waits, delete its file and append its last text to `docs/handoff-history.md` (union-merged by `.gitattributes`, so appends from two branches do not conflict). Generated files (`docs/load-order.md`, `node-field.html`, `previews/omniversal-tuner.html`): resolve a conflict by regenerating, never by hand.

## Current task
Status is one file per open workstream in `docs/status/` (rules in "Handoff" above). Read all of them at session start; `python3 tools/branches.py` lists branches not on `main`.
