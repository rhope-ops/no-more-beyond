# Claude Code (cloud) lane: validation and delegated code work

Kept here so Tyler and the claude.ai session can version it. Created 2026-11-03.

## Why this lane exists
The claude.ai session (Cowork) is where Tyler talks design, reviews visuals, decides [OPEN] items and keeps the
claude.ai Project (NMB Context). Execution-heavy work runs better here: the repo is checked out, the test stack is
cached by the setup script, and each job is one focused session. Probe on 2026-11-03 confirmed this environment has
`Artifact` (read/publish), `ArtifactData` (artifact databases) and `ArtifactComments`; it does **not** see the
claude.ai Project or its docs. So the claude.ai session writes a brief; Claude Code executes it and reports in a PR.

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
2. **Delegated code changes** from a brief: refactors, tool work, perf fixes with a measurable target, tests.
3. **GPT PR pre-review**: run the PR's checks and post the results as a PR comment so the claude.ai session can merge
   from the report instead of re-running everything.
4. **Card sync** ("sync cards" in a brief): follow CLAUDE.md "Card sync" exactly, including the "Before sync" / "Sync:"
   version documents. Code changes go to the `cc/` PR. Anything ambiguous, contradicting design.md or needing an
   [OPEN] decision is listed in the PR, not decided.
5. **Visual sync** ("sync visuals" in a brief): port `approvedParams` only, per CLAUDE.md; profile with
   `tools/drawprof.py` before/after; never write to the tuner's database except to record what was ported.
6. **Deploy**, only when the brief says Tyler asked for it, and only from `main` after the PR is merged: bump
   `GAME.version` once in `catalog.js` (commit on a `cc/deploy-vNN` PR first if main doesn't have it), read the game
   artifact first, publish every file `index.html` loads to the same URL, then load the published page and confirm
   zero console errors and zero 404s. If a publish is refused because the artifact changed, merge onto the newer
   version; **never force-publish**.

## What it does not do
- No design decisions, card numbers it wasn't given, art/audio taste calls, or [OPEN] items: list candidates.
- No artifact writes outside items 4 to 6 (Card Editor, Visual Tuner record-of-port, game deploy). No new artifacts
  except preview pages a brief asks for.
- No merges to `main` (the claude.ai session or Tyler merges), no edits in GPT's open branches. Lanes and git safety
  in `AGENTS.md` apply in full (never force-push).
- It can't read the claude.ai Project. Durable working rules it needs must be in the repo (CLAUDE.md, AGENTS.md,
  this file).

## Branches and PRs
- Branch `cc/<topic>` from current `main`; one PR per brief. Title starts with `CC:`.
- PR body: what ran, exact commands, results table (before -> after, % change, noise note), anything not done, and
  the next command to resume. Commit messages and PR bodies keep the session trailer Claude Code adds.

## Briefs
One file per job in `docs/tasks/cc-<topic>.md`: goal, branch, allowed files, done criteria, checks, and "no design
decisions; list candidates". The claude.ai session ends each brief with a paste-ready prompt for Tyler.

## Session start (every time)
`git pull`, read `AGENTS.md` (Current task) -> `CLAUDE.md` -> `docs/claude-context.md` -> `CODEMAP.md` -> the brief. Check the Tools table before
writing any script; promote reusable scripts per CLAUDE.md "Tools first". Run `python3 tools/smoke.py` before changing
anything.
