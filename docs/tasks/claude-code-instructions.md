# Claude Code (cloud) lane: validation and delegated code work

Kept here so Tyler and the claude.ai session can version it. Created 2026-11-03.

## Why this lane exists
The claude.ai session (Cowork) owns design, art, audio, cards, PR merges and deploys, and is the only one with the
artifact tools (Card Editor, Visual Tuner, Music Desk, game page, Project docs). Long check runs there cost a full
clone plus many tool calls per session. A Claude Code cloud session starts with the repo checked out, the test stack
cached by the environment's setup script, and runs scripts end to end. So the claude.ai session writes a brief and
hands it over; Claude Code runs it and reports in a PR.

## Environment
- claude.ai/code, environment **NMB validation**: setup script = `tools/cloud-setup.sh` (paste the file). Network
  **Limited** with **Allow package managers**, plus the three Playwright download hosts if the dialog takes extra
  domains (`cdn.playwright.dev`, `playwright.download.prss.microsoft.com`, `playwright.azureedge.net`); if it doesn't,
  **Full**. "Add artifact domains" is not needed for this lane.
- Ubuntu 24.04, repo cloned per session. One browser job at a time (`--jobs 1` where a tool has it); headless and muted.
- Headless is software rendering: use numbers for code-change comparisons only. Tyler's Shift+B / Shift+P are the
  real-device check.

## What Claude Code does
1. **Validation runs** on a branch, a PR or main: `tools/smoke.py`, `tools/equiv.py --ref <ref>`,
   `tools/equiv_scenarios.py`, `tools/bench.py` alternating pairs, `tools/drawprof.py`, `tools/screens.py`,
   `tools/music/mixlive.py`. Report in the PR (or a new `cc/<topic>` PR for main) with before/after numbers.
2. **Delegated code changes** the claude.ai session specifies in a brief: refactors, tool work, perf fixes with a
   measurable target, test coverage.
3. **GPT PR pre-review**: run the PR's checks and post the results as a PR comment so the claude.ai session can merge
   from the report instead of re-running everything.

## What it does not do
- No design decisions, card numbers, art/audio taste calls, or [OPEN] items: list candidates in the PR.
- No artifact work (it has no access) and no deploys, version bumps or merges to `main`.
- No edits in GPT's open branches. Lanes and git safety in `AGENTS.md` apply in full (never force-push).

## Branches and PRs
- Branch `cc/<topic>` from current `main`; one PR per brief. Title starts with `CC:`.
- PR body: what ran, exact commands, results table (before -> after, % change, noise note), anything not done, and
  the next command to resume. Commit messages and PR bodies keep the session trailer Claude Code adds.

## Briefs
One file per job in `docs/tasks/cc-<topic>.md`: goal, branch, allowed files, done criteria, checks, and "no design
decisions; list candidates". The claude.ai session ends each brief with a paste-ready prompt for Tyler.

## Session start (every time)
`git pull`, read `AGENTS.md` (Current task) -> `CLAUDE.md` -> `CODEMAP.md` -> the brief. Check the Tools table before
writing any script; promote reusable scripts per CLAUDE.md "Tools first". Run `python3 tools/smoke.py` before changing
anything.
