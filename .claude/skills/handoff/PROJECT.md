# Handoff: what No More Beyond adds

Read with the `handoff` skill (plugin `anthropic-skills:handoff`); this file wins over it (AGENTS.md "Skills"). docs/NEXT_PROMPT.md is the short index of the files below.

## Start every session
1. Pull `main`, read `docs/NEXT_PROMPT.md`, then only the file in `docs/status/` of your own workstream.
2. Run `python3 tools/branches.py`. For each `AWAITING MERGE OK` or `AWAITING DEPLOY OK` line in `docs/status/`, ask the Administrator that question first. For any other OPEN branch whose work is finished, tell the Administrator and offer to merge it.

## Resume
1. Pull the branch you will work on. Other sessions push too.
2. Read the file in `docs/status/` of your own workstream; without one, pick from `docs/tasks/master-plan.md` (its queue rules say how). Finish or undo any half-done step named there first.
3. `python3 tools/smoke.py` must pass before you change anything, so you know any later failure is yours. Cloud sessions get Playwright 1.63.0 from the "NMB" environment setup script or, in any other environment, from the SessionStart hook `.claude/hooks/session-start.sh`; by hand: `pip install playwright==1.63.0` and `export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` (Chromium build 1243 is preinstalled there).

## Handoff
Evidence: commit a summary (tables, digests, commands) under `docs/audit/`; attach raw JSON/logs over 500 KB to the PR instead. `docs/audit/` is already 29 MB and every session clones it; `check.py` enforces the limit.
Commit what passes before your context or usage runs out; uncommitted work is lost. Status lives in `docs/status/`, one file per open workstream (`<topic>.md`, max 8 lines: what is done, what is half-done, the next command, blockers). Edit only your own file, so parallel sessions do not conflict. When the workstream is merged and nothing waits, delete its file and append its last text to `docs/handoff-history.md` (union-merged by `.gitattributes`, so appends from two branches do not conflict). Generated files (`docs/load-order.md`, `node-field.html`, `previews/omniversal-tuner.html`): resolve a conflict by regenerating, never by hand.

## Current task
Status is one file per open workstream in `docs/status/` (rules in "Handoff" above). Read only your own at session start; `python3 tools/branches.py` lists branches not on `main`.

## Kept from the repo copy of 2026-12-14 (not in the plugin skill; these win over it)

- Approved plan: A plan made from a source plan first lists every source item as in, out or later, with a count table; the Maintainer approves that list before the plan; `python3 scripts/log_check.py --coverage <file>` fails on an unmarked or "ask" row or a count mismatch (T7).
- 5. Deliver it like any change (`.claude/skills/deliver/SKILL.md`): a handoff alone is lane A.
- Session names, step 6. Archive (the Maintainer, 2026-12-14): never archive the Maintainer's own top-level session. A coordinator archives a child session it started only when every pull request of that child is merged or closed, its checks were green, a fresh review passed, nothing the child started is pending, and nothing waits on the Maintainer; it lists each archived session in its turn summary. For a top-level session, write in the turn summary that it is ready for the Maintainer to review and archive, and leave it open.
